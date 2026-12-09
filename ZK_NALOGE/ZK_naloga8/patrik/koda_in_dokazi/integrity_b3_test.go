// B3 – Avtentičnost: zavrnitev nepristnih zahtev v IntegrityMiddleware.
// Datoteka se ne nahaja v repozitoriju backend; skript meritve-b3.sh jo skopira
// v začasno kopijo modula (backend/private/tests/naloga8/) in zažene z go test.
package naloga8

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/ismarM/quizio/internal/httpapi"
)

const secret = "naloga8-test-secret"

type req struct {
	method, path, body string
	id, email, admin   string
	ts                 string
	sig                string
	omitTS, omitSig    bool
}

func sign(key, path, ts, id, email, admin, body string) string {
	m := hmac.New(sha256.New, []byte(key))
	for _, p := range []string{path, ts, id, email, admin, body} {
		m.Write([]byte(p))
	}
	return hex.EncodeToString(m.Sum(nil))
}

func now(offset time.Duration) string {
	return strconv.FormatInt(time.Now().Add(offset).UnixMilli(), 10)
}

// valid vrne pravilno podpisano zahtevo, ki jo BFF pošlje kot navaden uporabnik.
func valid() req {
	r := req{method: http.MethodPut, path: "/api/quizzes/7", body: `{"title":"x"}`,
		id: "12", email: "user@example.com", admin: "false", ts: now(0)}
	r.sig = sign(secret, r.path, r.ts, r.id, r.email, r.admin, r.body)
	return r
}

func send(t *testing.T, r req) int {
	t.Helper()
	reached := false
	h := httpapi.IntegrityMiddleware(secret)(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		reached = true
		w.WriteHeader(http.StatusOK)
	}))
	hr := httptest.NewRequest(r.method, r.path, strings.NewReader(r.body))
	hr.RemoteAddr = "172.18.0.4:51234" // naslov vsebnika next, ne 127.0.0.1
	hr.Header.Set("X-User-Id", r.id)
	hr.Header.Set("X-User-Email", r.email)
	hr.Header.Set("X-User-IsAdmin", r.admin)
	if !r.omitTS {
		hr.Header.Set("X-Timestamp", r.ts)
	}
	if !r.omitSig {
		hr.Header.Set("X-Signature", r.sig)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, hr)
	if reached && rec.Code != http.StatusOK {
		t.Fatalf("handler reached but status %d", rec.Code)
	}
	return rec.Code
}

func TestB3Control(t *testing.T) {
	if code := send(t, valid()); code != http.StatusOK {
		t.Fatalf("kontrolna (pristna) zahteva: pričakovano 200, dobljeno %d", code)
	}
}

func TestB3InauthenticRequests(t *testing.T) {
	cases := []struct {
		name string
		mut  func(r *req)
	}{
		{"01 brez podpisa", func(r *req) { r.omitSig = true }},
		{"02 brez casovnega ziga", func(r *req) { r.omitTS = true }},
		{"03 napacen kljuc", func(r *req) { r.sig = sign("napacen-kljuc", r.path, r.ts, r.id, r.email, r.admin, r.body) }},
		{"04 neveljaven podpis (hex)", func(r *req) { r.sig = strings.Repeat("ab", 32) }},
		{"05 neveljaven podpis (ni hex)", func(r *req) { r.sig = "zz-not-hex" }},
		{"06 casovni zig -11 s", func(r *req) {
			r.ts = now(-11 * time.Second)
			r.sig = sign(secret, r.path, r.ts, r.id, r.email, r.admin, r.body)
		}},
		{"07 casovni zig +11 s", func(r *req) {
			r.ts = now(11 * time.Second)
			r.sig = sign(secret, r.path, r.ts, r.id, r.email, r.admin, r.body)
		}},
		{"08 spremenjena pot", func(r *req) { r.path = "/api/quizzes/8" }},
		{"09 spremenjeno telo", func(r *req) { r.body = `{"title":"y"}` }},
		{"10 spremenjena glava X-User-Id", func(r *req) { r.id = "1" }},
		{"11 spremenjena glava X-User-Email", func(r *req) { r.email = "admin@example.com" }},
		{"12 spremenjena glava X-User-IsAdmin", func(r *req) { r.admin = "true" }},
		{"13 spremenjena HTTP metoda (PUT -> DELETE)", func(r *req) { r.method = http.MethodDelete }},
	}
	rejected := 0
	for _, c := range cases {
		r := valid()
		c.mut(&r)
		code := send(t, r)
		ok := code == http.StatusUnauthorized
		if ok {
			rejected++
		}
		t.Logf("B3 | %-45s | status %d | zavrnjena=%v", c.name, code, ok)
	}
	t.Logf("B3 REZULTAT: zavrnjenih %d od %d (%.1f %%)", rejected, len(cases), 100*float64(rejected)/float64(len(cases)))
	fmt.Printf("B3 REZULTAT: %d/%d\n", rejected, len(cases))
}
