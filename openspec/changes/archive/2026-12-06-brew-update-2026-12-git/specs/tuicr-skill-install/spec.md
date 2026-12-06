# Spec Delta

## MODIFIED Requirements

### Requirement: The skill's comment-type vocabulary tolerates the curated ids

The skill's documented legend (`issue`, `suggestion`, `note`, `praise`) SHALL NOT constrain the ids configured in `tuicr-config`. `tuicr review comments` emits the configured `comment_type` string verbatim and never the `definition`, so ids outside the legend — `question` and `nit` — reach the agent as plain English rather than as an error. The same tolerance covers writes: since tuicr 0.30 the skill leaves `--type` out (stored as `none`) unless the config defines the type, and an unconfigured id such as `note` is still accepted as a custom type — hardcoded fallback color, outside the Tab cycle — with a non-blocking stderr warning. No config change is required.

#### Scenario: Unmapped ids degrade to plain English

- **WHEN** an agent reads comments typed `question` or `nit`
- **THEN** `comment_type` carries those ids verbatim
- **AND** neither the CLI nor the skill errors on an id outside its documented legend

#### Scenario: Agent-written note comments are accepted unconfigured

- **WHEN** an agent runs `tuicr review add --type note`
- **THEN** tuicr stores the comment as an unconfigured custom type rather than erroring
- **AND** it renders with tuicr's hardcoded fallback color for `note`, outside the Tab-cycle set
- **AND** tuicr prints a non-blocking warning to stderr that lists the configured types, instead of rejecting the write

#### Scenario: Agent comments default to untyped

- **WHEN** an agent following the skill runs `tuicr review add` without `--type`
- **THEN** tuicr stores the comment with `comment_type` `none` and prints no warning
