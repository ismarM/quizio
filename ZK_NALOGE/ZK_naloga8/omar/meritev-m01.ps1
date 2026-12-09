$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$repository = Resolve-Path (Join-Path $PSScriptRoot '../../..')
$output = Join-Path $PSScriptRoot 'dokazila/M01-pregled.txt'
New-Item -ItemType Directory -Force (Split-Path $output) | Out-Null

$omar = 'testing/functional_testing/omar'
$patrik = 'testing/functional_testing/tests'
$quiz = 'backend/internal/httpapi/quizzes'
$attempt = 'backend/internal/httpapi/attempts'

# Vsak sklop ima vnaprej določene sledi od implementacije do konkretnega testa.
$groups = @(
    @{ Name = 'Prijava in seja'; Checks = @(
        @('signInWithEmailAndPassword\(auth, email, password\)', 'next/src/app/login/LoginForm.tsx'),
        @('await adminAuth.createSessionCookie', 'next/src/app/api/session/route.ts'),
        @('TC-01-04 preferences survive a new session', "$patrik/01-theme-language.spec.ts")
    ) },
    @{ Name = 'Brskanje in podrobnosti'; Checks = @(
        @('<QuizBrowser', 'next/src/app/quizzes/page.tsx'),
        @('<QuizDetailCard', 'next/src/app/quizzes/[id]/page.tsx'),
        @('await searchQuiz\(page, quiz.title|await expect\(page\).toHaveURL.*quizzes/', "$omar/support.ts"),
        @('await startQuiz\(userPage, quiz\)', "$omar/scenarios.spec.ts")
    ) },
    @{ Name = 'Skrbniško upravljanje'; Checks = @(
        @('func .* CreateQuiz\(', "$quiz/create_quiz.go"),
        @('func .* PublishQuiz\(', "$quiz/publish_quiz.go"),
        @('TC-02-02 create a minimal quiz', "$patrik/02-admin-create-quiz.spec.ts"),
        @('ISM-FT-01.*objava osnutka', 'testing/functional_testing/ismar/scenarios.spec.ts')
    ) },
    @{ Name = 'Sestavljanje vprašanj'; Checks = @(
        @('qtx.CreateQuestion|qtx.CreateAnswer', "$quiz/create_quiz.go"),
        @('TC-02-03 create a full quiz', "$patrik/02-admin-create-quiz.spec.ts")
    ) },
    @{ Name = 'Reševanje in shranjevanje odgovorov'; Checks = @(
        @('UpsertAttemptQuestion', "$attempt/update_attempt_status.go"),
        @('OMR-FT-02.*osvežitev|restored.json', 'ZK_NALOGE/ZK_naloga6/omar/testi/additional.spec.ts')
    ) },
    @{ Name = 'Zaključek in rezultat'; Checks = @(
        @('h.buildAttemptResult', "$attempt/finish_attempt.go"),
        @('ISM-FT-02.*ročna oddaja in rezultat 2/5', 'testing/functional_testing/ismar/scenarios.spec.ts'),
        @('OMR-FT-02.*samodejno zaključi', "$omar/scenarios.spec.ts")
    ) },
    @{ Name = 'Zgodovina in nastavitve'; Checks = @(
        @('/api/users/me/submissions', 'next/src/app/dashboard/page.tsx'),
        @('func .* UpdatePreferences\(', 'backend/internal/httpapi/users/update_preferences.go'),
        @('TC-03-01 the finished attempt is listed', "$patrik/03-attempt-history.spec.ts"),
        @('TC-01-02 save the dark theme', "$patrik/01-theme-language.spec.ts")
    ) },
    @{ Name = 'Lestvica'; Checks = @(
        @('func .* StreamLeaderboard\(', "$quiz/stream_leaderboard.go"),
        @('OMR-FT-03.*prek SSE|row.toContainText', "$omar/scenarios.spec.ts")
    ) }
)

Push-Location $repository
try {
    $matched = 0
    $lines = @("M01 - matrika sledljivosti", (git rev-parse HEAD), (rg --version | Select-Object -First 1))
    foreach ($group in $groups) {
        $foundAll = $true
        $lines += '', $group.Name
        foreach ($check in $group.Checks) {
            $lines += "> rg --no-heading -n -H -- '$($check[0])' '$($check[1])'"
            $lines += rg --no-heading -n -H -- $check[0] $check[1]
            if ($LASTEXITCODE -eq 1) { $foundAll = $false }
            if ($LASTEXITCODE -gt 1) { throw "Napaka pri branju $($check[1])." }
        }
        if ($foundAll) { $matched++ }
        $lines += "Sledi potrjene: $foundAll"
    }
    $lines += '', "I = $matched od 8", "M01 = $(100 * $matched / 8) %"
    $lines | Set-Content -Encoding utf8 -LiteralPath $output
    $lines | Select-Object -Last 3
} finally {
    Pop-Location
}
