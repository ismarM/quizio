// ckgo – statični analizator metrik CK (WMC, CBO, LCOM4) in ciklomatične
// kompleksnosti za Go kodo. Pripravljen za Nalogo 9 (Quizio), ker SonarQube
// za Go ne računa metrik Chidamberja in Kemererja.
//
// "Razred" je imenovani tip (struct), ki ima vsaj eno metodo.
//
//	CC(f)  = 1 + if + for/range + case v switch (brez default) + && + ||
//	         Enako kot SonarQube (Go): veje `case` v stavku `select` se ne štejejo.
//	         Odločitve v anonimnih funkcijah (closure) se štejejo v obdajajočo funkcijo.
//	WMC(T) = vsota CC(m) vseh metod m tipa T (CK 1994, utež = McCabe CC).
//	CBO(T) = število različnih imenovanih tipov U != T iz projekta, za katere velja,
//	         da T uporablja U (polja, podpisi in telesa metod: tipi, klici metod,
//	         dostopi do polj) ALI U uporablja T (v svojih poljih ali metodah).
//	         CBO_all šteje tudi tipe iz standardne knjižnice in zunanjih modulov.
//	LCOM4(T) = število povezanih komponent grafa, kjer so vozlišča metode tipa T,
//	         povezava pa obstaja, če metodi uporabljata isto polje T ali če ena
//	         kliče drugo (Hitz & Montazeri 1995).
//
// Uporaba: ckgo -dir <modul> -prefix <module path> [-exclude regex] ./...
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"go/ast"
	"go/token"
	"go/types"
	"os"
	"regexp"
	"sort"
	"strings"

	"golang.org/x/tools/go/packages"
)

type FuncResult struct {
	Name     string `json:"name"`
	Receiver string `json:"receiver,omitempty"`
	File     string `json:"file"`
	Line     int    `json:"line"`
	CC       int    `json:"cc"`
	Closures int    `json:"closures"`
}

type TypeResult struct {
	Type    string     `json:"type"`
	File    string     `json:"file"`
	NOM     int        `json:"nom"`
	WMC     int        `json:"wmc"`
	CBO     int        `json:"cbo"`
	CBOAll  int        `json:"cbo_all"`
	LCOM4   int        `json:"lcom4"`
	Coupled []string   `json:"coupled"`
	Comps   [][]string `json:"lcom4_components"`
}

type Output struct {
	Functions []FuncResult `json:"functions"`
	Types     []TypeResult `json:"types"`
}

var (
	dir     = flag.String("dir", ".", "korenski imenik modula")
	prefix  = flag.String("prefix", "", "pot modula (tipi s to predpono štejejo kot projektni)")
	exclude = flag.String("exclude", "", "regex poti datotek, ki se izločijo")
)

func namedOf(t types.Type) *types.Named {
	for {
		switch x := t.(type) {
		case *types.Pointer:
			t = x.Elem()
		case *types.Alias:
			t = types.Unalias(x)
		case *types.Named:
			return x
		default:
			return nil
		}
	}
}

// collectTypes doda vse imenovane tipe, ki se pojavijo v sestavljenem tipu t.
func collectTypes(t types.Type, out map[*types.TypeName]bool, seen map[types.Type]bool) {
	if t == nil || seen[t] {
		return
	}
	seen[t] = true
	switch x := t.(type) {
	case *types.Alias:
		collectTypes(types.Unalias(x), out, seen)
	case *types.Named:
		out[x.Obj()] = true
		if args := x.TypeArgs(); args != nil {
			for i := 0; i < args.Len(); i++ {
				collectTypes(args.At(i), out, seen)
			}
		}
	case *types.Pointer:
		collectTypes(x.Elem(), out, seen)
	case *types.Slice:
		collectTypes(x.Elem(), out, seen)
	case *types.Array:
		collectTypes(x.Elem(), out, seen)
	case *types.Map:
		collectTypes(x.Key(), out, seen)
		collectTypes(x.Elem(), out, seen)
	case *types.Chan:
		collectTypes(x.Elem(), out, seen)
	case *types.Signature:
		for i := 0; i < x.Params().Len(); i++ {
			collectTypes(x.Params().At(i).Type(), out, seen)
		}
		for i := 0; i < x.Results().Len(); i++ {
			collectTypes(x.Results().At(i).Type(), out, seen)
		}
	case *types.Struct:
		for i := 0; i < x.NumFields(); i++ {
			collectTypes(x.Field(i).Type(), out, seen)
		}
	}
}

func cyclomatic(body *ast.BlockStmt) (cc, closures int) {
	cc = 1
	if body == nil {
		return
	}
	ast.Inspect(body, func(n ast.Node) bool {
		switch x := n.(type) {
		case *ast.IfStmt, *ast.ForStmt, *ast.RangeStmt:
			cc++
		case *ast.CaseClause:
			if x.List != nil {
				cc++
			}
		case *ast.BinaryExpr:
			if x.Op == token.LAND || x.Op == token.LOR {
				cc++
			}
		case *ast.FuncLit:
			closures++
		}
		return true
	})
	return
}

type typeInfo struct {
	obj     *types.TypeName
	file    string
	methods []*ast.FuncDecl
	uses    map[*types.TypeName]bool
}

func main() {
	flag.Parse()
	var excl *regexp.Regexp
	if *exclude != "" {
		excl = regexp.MustCompile(*exclude)
	}
	cfg := &packages.Config{
		Mode: packages.NeedName | packages.NeedFiles | packages.NeedSyntax |
			packages.NeedTypes | packages.NeedTypesInfo,
		Dir: *dir,
	}
	pkgs, err := packages.Load(cfg, flag.Args()...)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	if packages.PrintErrors(pkgs) > 0 {
		os.Exit(1)
	}

	rel := func(p string) string {
		return strings.TrimPrefix(strings.TrimPrefix(p, *dir), "/")
	}
	isProject := func(tn *types.TypeName) bool {
		return tn.Pkg() != nil && strings.HasPrefix(tn.Pkg().Path(), *prefix)
	}

	var out Output
	all := map[*types.TypeName]*typeInfo{} // vsi imenovani tipi v obsegu
	get := func(tn *types.TypeName, file string) *typeInfo {
		ti := all[tn]
		if ti == nil {
			ti = &typeInfo{obj: tn, uses: map[*types.TypeName]bool{}}
			all[tn] = ti
		}
		if file != "" && ti.file == "" {
			ti.file = file
		}
		return ti
	}

	infoOf := map[*ast.FuncDecl]*types.Info{}
	for _, pkg := range pkgs {
		for _, f := range pkg.Syntax {
			fname := rel(pkg.Fset.Position(f.Pos()).Filename)
			if excl != nil && excl.MatchString(fname) {
				continue
			}
			for _, decl := range f.Decls {
				switch d := decl.(type) {
				case *ast.GenDecl:
					for _, s := range d.Specs {
						ts, ok := s.(*ast.TypeSpec)
						if !ok || ts.Assign.IsValid() { // aliasi niso novi tipi
							continue
						}
						tn := pkg.TypesInfo.Defs[ts.Name].(*types.TypeName)
						ti := get(tn, fname)
						collectTypes(tn.Type().Underlying(), ti.uses, map[types.Type]bool{})
					}
				case *ast.FuncDecl:
					cc, cl := cyclomatic(d.Body)
					fr := FuncResult{Name: d.Name.Name, File: fname,
						Line: pkg.Fset.Position(d.Pos()).Line, CC: cc, Closures: cl}
					if d.Recv != nil && len(d.Recv.List) > 0 {
						if nt := namedOf(pkg.TypesInfo.TypeOf(d.Recv.List[0].Type)); nt != nil {
							fr.Receiver = nt.Obj().Name()
							ti := get(nt.Obj(), "")
							ti.methods = append(ti.methods, d)
							infoOf[d] = pkg.TypesInfo
						}
					}
					out.Functions = append(out.Functions, fr)
				}
			}
		}
	}

	ccOf := map[*ast.FuncDecl]int{}
	for _, ti := range all {
		for _, m := range ti.methods {
			info := infoOf[m]
			cc, _ := cyclomatic(m.Body)
			ccOf[m] = cc
			// podpis metode
			if sig, ok := info.Defs[m.Name].Type().(*types.Signature); ok {
				for i := 0; i < sig.Params().Len(); i++ {
					collectTypes(sig.Params().At(i).Type(), ti.uses, map[types.Type]bool{})
				}
				for i := 0; i < sig.Results().Len(); i++ {
					collectTypes(sig.Results().At(i).Type(), ti.uses, map[types.Type]bool{})
				}
			}
			if m.Body == nil {
				continue
			}
			ast.Inspect(m.Body, func(n ast.Node) bool {
				switch x := n.(type) {
				case *ast.Ident:
					if tn, ok := info.Uses[x].(*types.TypeName); ok {
						collectTypes(tn.Type(), ti.uses, map[types.Type]bool{})
					}
				case *ast.SelectorExpr:
					if sel, ok := info.Selections[x]; ok {
						if nt := namedOf(sel.Recv()); nt != nil {
							ti.uses[nt.Obj()] = true
						}
					}
				}
				return true
			})
		}
	}

	// obratna smer (aferentna sklopljenost)
	usedBy := map[*types.TypeName]map[*types.TypeName]bool{}
	for tn, ti := range all {
		for u := range ti.uses {
			if usedBy[u] == nil {
				usedBy[u] = map[*types.TypeName]bool{}
			}
			usedBy[u][tn] = true
		}
	}

	for tn, ti := range all {
		if len(ti.methods) == 0 || ti.file == "" {
			continue
		}
		tr := TypeResult{Type: tn.Pkg().Name() + "." + tn.Name(), File: ti.file, NOM: len(ti.methods)}
		for _, m := range ti.methods {
			tr.WMC += ccOf[m]
		}
		coupled := map[*types.TypeName]bool{}
		for u := range ti.uses {
			coupled[u] = true
		}
		for u := range usedBy[tn] {
			coupled[u] = true
		}
		delete(coupled, tn)
		for u := range coupled {
			if u.Pkg() == nil { // predeklarirani (error, any)
				continue
			}
			tr.CBOAll++
			if isProject(u) {
				tr.CBO++
				tr.Coupled = append(tr.Coupled, u.Pkg().Name()+"."+u.Name())
			}
		}
		sort.Strings(tr.Coupled)

		// LCOM4
		idx := map[string]int{}
		for i, m := range ti.methods {
			idx[m.Name.Name] = i
		}
		parent := make([]int, len(ti.methods))
		for i := range parent {
			parent[i] = i
		}
		var find func(int) int
		find = func(i int) int {
			if parent[i] != i {
				parent[i] = find(parent[i])
			}
			return parent[i]
		}
		fieldUsers := map[string][]int{}
		for i, m := range ti.methods {
			info := infoOf[m]
			if m.Body == nil {
				continue
			}
			ast.Inspect(m.Body, func(n ast.Node) bool {
				x, ok := n.(*ast.SelectorExpr)
				if !ok {
					return true
				}
				sel, ok := info.Selections[x]
				if !ok {
					return true
				}
				nt := namedOf(sel.Recv())
				if nt == nil || nt.Obj() != tn {
					return true
				}
				switch sel.Kind() {
				case types.FieldVal:
					fieldUsers[sel.Obj().Name()] = append(fieldUsers[sel.Obj().Name()], i)
				case types.MethodVal:
					if j, ok := idx[sel.Obj().Name()]; ok {
						parent[find(i)] = find(j)
					}
				}
				return true
			})
		}
		for _, us := range fieldUsers {
			for _, u := range us[1:] {
				parent[find(u)] = find(us[0])
			}
		}
		comps := map[int][]string{}
		for i, m := range ti.methods {
			r := find(i)
			comps[r] = append(comps[r], m.Name.Name)
		}
		tr.LCOM4 = len(comps)
		for _, c := range comps {
			sort.Strings(c)
			tr.Comps = append(tr.Comps, c)
		}
		sort.Slice(tr.Comps, func(a, b int) bool { return len(tr.Comps[a]) > len(tr.Comps[b]) })
		out.Types = append(out.Types, tr)
	}
	sort.Slice(out.Types, func(a, b int) bool { return out.Types[a].WMC > out.Types[b].WMC })
	sort.Slice(out.Functions, func(a, b int) bool { return out.Functions[a].CC > out.Functions[b].CC })

	enc := json.NewEncoder(os.Stdout)
	enc.SetIndent("", "  ")
	enc.Encode(out)
}
