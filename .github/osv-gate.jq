# CVE gate over `osv-scanner --format json` output. One rule, three outputs:
#   jq -e -f osv-gate.jq                        exit 0 passes, exit 1 blocks
#   jq -r --arg output annotations -f ...       workflow commands, one per group
#   jq -r --arg output summary -f ...           Markdown table of every group
#
# A group blocks when its max_severity (a CVSS score, as a string) is 7.0 or
# more. An unscored group passes only when it names at least one advisory and
# every advisory it names is labelled LOW or MODERATE.

def blocks($advisories):
  (.max_severity // "") as $score
  | if $score == "" then
      ((.ids | length) > 0
        and all(.ids[]; $advisories[.].database_specific.severity | IN("LOW", "MODERATE")))
      | not
    else
      ($score | tonumber) >= 7
    end;

def findings:
  .results[].packages[]
  | .package as $package
  | INDEX(.vulnerabilities[]?; .id) as $advisories
  | .groups[]
  | {package: $package, ids: (.ids // []), max_severity, blocks: blocks($advisories)};

if $ARGS.named.output == "annotations" then
  findings
  | (if .blocks then "error" else "warning" end) as $level
  | "\(.ids | join(", ")) \(.package.name)@\(.package.version) max_severity=\(.max_severity // "")"
  | gsub("%"; "%25") | gsub("\r"; "%0D") | gsub("\n"; "%0A")
  | "::\($level)::\(.)"
elif $ARGS.named.output == "summary" then
  [findings]
  | sort_by((if .blocks then 0 else 1 end), -((.max_severity // "") | tonumber? // 0))
  | "## CVE gate",
    "",
    "\(length) finding groups, \(map(select(.blocks)) | length) blocking (CVSS >= 7.0, or unscored and not all LOW/MODERATE).",
    if length > 0 then
      "",
      "| Advisories | Package | Score | Blocks |",
      "| --- | --- | --- | --- |",
      (.[] | "| \(.ids | join(", ")) | `\(.package.name)@\(.package.version)` | \(.max_severity // "" | if . == "" then "unscored" else . end) | \(if .blocks then "yes" else "no" end) |")
    else empty end
else
  any(findings; .blocks) | not
end
