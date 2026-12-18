<#
.SYNOPSIS
PowerShell runner for standalone skill repository llm-code-generation-sandbox-exec.
#>
[CmdletBinding()]
param(
    [ValidateSet('Info', 'Checklist', 'Template', 'Validate', 'InstallLocal')]
    [string]$Mode = 'Info',
    [string]$Path = '',
    [string]$TargetDir = '.agents/skills/llm-code-generation-sandbox-exec'
)

$ErrorActionPreference = 'Stop'
$SkillId = '192'
$SkillSlug = 'llm-code-generation-sandbox-exec'
$RepoUrl = 'https://github.com/vbc-official/llm-code-generation-sandbox-exec.git'

$RequiredInputs = @(
    @{ Field = 'Target Language & Toolchain'; Detail = 'Language runtime, package versions, linter/typechecker, and test runner.' },
    @{ Field = 'Sandbox Isolation Profile'; Detail = 'Container/microVM limits (CPU, RAM, disk, wall-clock timeout, network disabled or allowlisted).' },
    @{ Field = 'Repo / Task Context'; Detail = 'Relevant source files, interfaces, and acceptance tests.' },
    @{ Field = 'Repair Budget'; Detail = 'Maximum edit-test cycles (typically 2 to 5) before aborting.' }
)
$Checklist = @(
    'Hardened sandbox runner with CPU/RAM/network/timeout isolation.',
    'Lint + typecheck + test verification pipeline.',
    'Bounded self-repair loop with duplicate-error circuit breaker.',
    'Test-tampering diff guard and clean artifact/patch exporter.'
)

switch ($Mode) {
    'Info' {
        [PSCustomObject]@{
            Id = $SkillId
            Slug = $SkillSlug
            Title = 'Sandboxed Code Generation, Linting, and Test-Verified Self-Repair'
            Category = 'AI, LLM & Agent Engineering'
            RequiredInputs = $RequiredInputs.Count
            ChecklistItems = $Checklist.Count
            CloneCommand = "git clone $RepoUrl $TargetDir"
        } | Format-List
    }
    'Checklist' {
        for ($i = 0; $i -lt $Checklist.Count; $i++) {
            Write-Output ("{0}. [ ] {1}" -f ($i + 1), $Checklist[$i])
        }
    }
    'Template' {
        $outPath = if ($Path) { $Path } else { "$SkillSlug-input.json" }
        $tpl = [ordered]@{}
        foreach ($item in $RequiredInputs) { $tpl[$item.Field] = '' }
        $tpl | ConvertTo-Json -Depth 4 | Set-Content -Path $outPath -Encoding UTF8
        Write-Output "Created template at $outPath"
    }
    'Validate' {
        if (-not $Path -or -not (Test-Path $Path)) { throw "Provide an existing JSON file via -Path." }
        $payload = Get-Content -Path $Path -Raw -Encoding UTF8 | ConvertFrom-Json
        $missing = @()
        $present = @()
        foreach ($item in $RequiredInputs) {
            $f = $item.Field
            $val = $payload.$f
            if ($null -eq $val -or [string]::IsNullOrWhiteSpace([string]$val)) { $missing += $f } else { $present += $f }
        }
        [PSCustomObject]@{ Skill = $SkillSlug; Ready = ($missing.Count -eq 0); Present = $present; Missing = $missing } | ConvertTo-Json -Depth 4
        if ($missing.Count -gt 0) { exit 2 }
    }
    'InstallLocal' {
        git clone $RepoUrl $TargetDir
    }
}
