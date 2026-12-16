package main

import (
	"encoding/json"
	"fmt"
	"go/ast"
	"go/importer"
	"go/parser"
	"go/scanner"
	"go/token"
	"go/types"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"slices"
	"strings"

	"github.com/fzipp/gocyclo"
)

type location struct {
	Path   string
	Name   string
	Line   int
	Column int
	End    int
}
type fileRow struct {
	Path string
	LOC  int
	SLOC int
}
type functionRow struct {
	location
	Owner string
	Kind  string
	SLOC  int
	CC    int
}
type objectRow struct {
	location
	WMC        int
	Methods    int
	Coupling   []string
	Responses  []string
	Unresolved int
}
type results struct {
	Files     []fileRow
	Functions []functionRow
	Objects   []objectRow
}
type packageExport struct {
	ImportPath string
	Export     string
}

func exportedPackages() (map[string]string, error) {
	command := exec.Command("go", "list", "-mod=readonly", "-export", "-deps", "-json", "./cmd/server", "./internal/...")
	command.Stderr = os.Stderr
	data, err := command.Output()
	if err != nil {
		return nil, err
	}
	decoder := json.NewDecoder(strings.NewReader(string(data)))
	exports := make(map[string]string)
	for {
		var item packageExport
		err := decoder.Decode(&item)
		if err == io.EOF {
			return exports, nil
		}
		if err != nil {
			return nil, err
		}
		exports[item.ImportPath] = item.Export
	}
}

func codeLines(path string, source []byte) (int, []int) {
	lines := strings.Split(strings.TrimSuffix(string(source), "\n"), "\n")
	if len(source) == 0 {
		return 0, nil
	}
	tokens := token.NewFileSet().AddFile(path, -1, len(source))
	var lexer scanner.Scanner
	lexer.Init(tokens, source, nil, 0)
	marked := make([]bool, len(lines))
	for {
		pos, kind, literal := lexer.Scan()
		if kind == token.EOF {
			break
		}
		if kind == token.SEMICOLON && literal == "\n" {
			continue
		}
		start := tokens.Line(pos)
		for line := start; line <= start+strings.Count(literal, "\n") && line <= len(lines); line++ {
			marked[line-1] = strings.TrimSpace(lines[line-1]) != ""
		}
	}
	var code []int
	for index, present := range marked {
		if present {
			code = append(code, index+1)
		}
	}
	return len(lines), code
}

func span(fset *token.FileSet, node ast.Node, name string) location {
	start := fset.PositionFor(node.Pos(), false)
	end := fset.PositionFor(node.End()-1, false)
	return location{filepath.ToSlash(start.Filename), name, start.Line, start.Column, end.Line}
}

func size(code []int, place location) int {
	start, _ := slices.BinarySearch(code, place.Line)
	end, _ := slices.BinarySearch(code, place.End+1)
	return end - start
}

func receiver(method *types.Func) *types.TypeName {
	recv := method.Type().(*types.Signature).Recv().Type()
	if pointer, ok := recv.(*types.Pointer); ok {
		recv = pointer.Elem()
	}
	return types.Unalias(recv).(*types.Named).Obj()
}

func identity(object types.Object) string {
	switch symbol := object.(type) {
	case *types.Func:
		return symbol.FullName()
	default:
		return symbol.Pkg().Path() + "." + symbol.Name()
	}
}

func addCoupling(node ast.Node, info *types.Info, own *types.TypeName, seen map[string]bool) {
	ast.Inspect(node, func(node ast.Node) bool {
		if identifier, ok := node.(*ast.Ident); ok {
			if referenced, ok := info.Uses[identifier].(*types.TypeName); ok && referenced.Pkg() != nil {
				if named, ok := types.Unalias(referenced.Type()).(*types.Named); ok && named.Obj() != own {
					seen[identity(named.Obj())] = true
				}
			}
		}
		return true
	})
}

func addCalls(body *ast.BlockStmt, info *types.Info, aliases map[*types.Var]*types.Func, seen map[string]bool) int {
	unresolved := 0
	ast.Inspect(body, func(node ast.Node) bool {
		if _, ok := node.(*ast.FuncLit); ok {
			return false
		}
		call, ok := node.(*ast.CallExpr)
		if !ok || info.Types[call.Fun].IsType() {
			return true
		}
		target := ast.Unparen(call.Fun)
		if info.Instances != nil {
			// Pri eksplicitni instanci generične funkcije je cilj osnovno ime.
			switch indexed := target.(type) {
			case *ast.IndexListExpr:
				target = indexed.X
			case *ast.IndexExpr:
				if id, ok := callIdentifier(indexed.X); ok {
					if _, instantiated := info.Instances[id]; instantiated {
						target = indexed.X
					}
				}
			}
		}
		if id, ok := callIdentifier(target); ok {
			switch object := info.Uses[id].(type) {
			case *types.Func:
				seen[identity(object)] = true
				return true
			case *types.Builtin:
				return true
			case *types.Var:
				if initial := aliases[object]; initial != nil {
					seen[identity(initial)] = true
					return true
				}
			}
		}
		unresolved++
		return true
	})
	return unresolved
}

// Ohrani začetne cilje krajevnih paketnih vzdevkov, ki jim koda ne piše.
func packageAliases(files []*ast.File, info *types.Info) map[*types.Var]*types.Func {
	result := make(map[*types.Var]*types.Func)
	for _, file := range files {
		for _, raw := range file.Decls {
			decl, ok := raw.(*ast.GenDecl)
			if !ok || decl.Tok != token.VAR {
				continue
			}
			for _, rawSpec := range decl.Specs {
				spec := rawSpec.(*ast.ValueSpec)
				if len(spec.Names) != len(spec.Values) {
					continue
				}
				for i, name := range spec.Names {
					id, ok := callIdentifier(ast.Unparen(spec.Values[i]))
					if !ok {
						continue
					}
					if initial, ok := info.Uses[id].(*types.Func); ok && !name.IsExported() {
						result[info.Defs[name].(*types.Var)] = initial
					}
				}
			}
		}
	}
	for _, file := range files {
		ast.Inspect(file, func(node ast.Node) bool {
			var writes []ast.Expr
			switch current := node.(type) {
			case *ast.AssignStmt:
				writes = current.Lhs
			case *ast.RangeStmt:
				writes = []ast.Expr{current.Key, current.Value}
			case *ast.UnaryExpr:
				if current.Op == token.AND {
					writes = []ast.Expr{current.X}
				}
			}
			for _, expression := range writes {
				if id, ok := ast.Unparen(expression).(*ast.Ident); ok {
					if variable, ok := info.Uses[id].(*types.Var); ok {
						delete(result, variable)
					}
				}
			}
			return true
		})
	}
	return result
}

func callIdentifier(target ast.Expr) (*ast.Ident, bool) {
	switch expression := target.(type) {
	case *ast.Ident:
		return expression, true
	case *ast.SelectorExpr:
		return expression.Sel, true
	default:
		return nil, false
	}
}

func keys(set map[string]bool) []string {
	result := make([]string, 0, len(set))
	for key := range set {
		result = append(result, key)
	}
	slices.Sort(result)
	return result
}

func measure(paths []string, out *results) error {
	exports, err := exportedPackages()
	if err != nil {
		return err
	}
	fset := token.NewFileSet()
	code := make(map[string][]int)
	groups := make(map[string][]*ast.File)
	for _, path := range paths {
		source, err := os.ReadFile(path)
		if err != nil {
			return err
		}
		file, err := parser.ParseFile(fset, path, source, parser.ParseComments)
		if err != nil {
			return err
		}
		if ast.IsGenerated(file) {
			return fmt.Errorf("nepričakovana generirana datoteka %s", path)
		}
		loc, sloc := codeLines(path, source)
		code[path] = sloc
		groups[filepath.ToSlash(filepath.Dir(path))] = append(groups[filepath.ToSlash(filepath.Dir(path))], file)
		out.Files = append(out.Files, fileRow{path, loc, len(sloc)})
	}
	module := "github.com/ismarM/quizio"
	lookup := importer.ForCompiler(fset, "gc", func(path string) (io.ReadCloser, error) {
		return os.Open(exports[path])
	})
	directories := make([]string, 0, len(groups))
	for directory := range groups {
		directories = append(directories, directory)
	}
	slices.Sort(directories)
	for _, directory := range directories {
		files := groups[directory]
		cfg := types.Config{Importer: lookup, Sizes: types.SizesFor("gc", runtime.GOARCH)}
		info := types.Info{
			Uses:      make(map[*ast.Ident]types.Object),
			Defs:      make(map[*ast.Ident]types.Object),
			Types:     make(map[ast.Expr]types.TypeAndValue),
			Instances: make(map[*ast.Ident]types.Instance),
		}
		if _, err := cfg.Check(module+"/"+directory, fset, files, &info); err != nil {
			return err
		}
		measurePackage(fset, files, &info, code, out)
	}
	return nil
}

func measurePackage(fset *token.FileSet, files []*ast.File, info *types.Info, code map[string][]int, out *results) {
	declarations := make(map[*types.TypeName]*ast.TypeSpec)
	methods := make(map[*types.TypeName][]*ast.FuncDecl)
	aliases := packageAliases(files, info)
	for _, file := range files {
		ast.Inspect(file, func(node ast.Node) bool {
			switch current := node.(type) {
			case *ast.TypeSpec:
				declarations[info.Defs[current.Name].(*types.TypeName)] = current
			case *ast.FuncDecl:
				if current.Body == nil {
					return false
				}
				place := span(fset, current, current.Name.Name)
				owner, kind := "", "funkcija"
				if current.Recv != nil {
					own := receiver(info.Defs[current.Name].(*types.Func))
					methods[own] = append(methods[own], current)
					owner, kind = identity(own), "metoda"
				}
				out.Functions = append(out.Functions, functionRow{place, owner, kind, size(code[place.Path], place), gocyclo.Complexity(current)})
			case *ast.FuncLit:
				place := span(fset, current, "<anonimna>")
				out.Functions = append(out.Functions, functionRow{place, "", "anonimna", size(code[place.Path], place), gocyclo.Complexity(current)})
			}
			return true
		})
	}
	names := make([]*types.TypeName, 0, len(methods))
	for own := range methods {
		names = append(names, own)
	}
	slices.SortFunc(names, func(a, b *types.TypeName) int { return strings.Compare(identity(a), identity(b)) })
	for _, own := range names {
		declared := methods[own]
		row := objectRow{location: span(fset, declarations[own], identity(own)), Methods: len(declared)}
		coupling := make(map[string]bool)
		responses := make(map[string]bool)
		addCoupling(declarations[own].Type, info, own, coupling)
		for _, method := range declared {
			row.WMC += gocyclo.Complexity(method)
			addCoupling(method.Type, info, own, coupling)
			responses[identity(info.Defs[method.Name])] = true
			row.Unresolved += addCalls(method.Body, info, aliases, responses)
		}
		row.Coupling, row.Responses = keys(coupling), keys(responses)
		out.Objects = append(out.Objects, row)
	}
}

func main() {
	if len(os.Args) != 2 {
		fmt.Fprintln(os.Stderr, "Podaj pot do modula backend.")
		os.Exit(1)
	}
	if err := os.Chdir(os.Args[1]); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	var paths []string
	if err := json.NewDecoder(os.Stdin).Decode(&paths); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	var out results
	if err := measure(paths, &out); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	if err := json.NewEncoder(os.Stdout).Encode(out); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
