# GitHub Labels Configuration

This document describes the standard labels used in this repository for issue and PR management.

## Issue Types
- `bug` (red) - Something isn't working
- `enhancement` (blue) - New feature or request
- `documentation` (light blue) - Improvements or additions to documentation
- `question` (purple) - Further information is requested

## Priority
- `priority: critical` (dark red) - Needs immediate attention
- `priority: high` (orange) - Important, should be addressed soon
- `priority: medium` (yellow) - Normal priority
- `priority: low` (light green) - Nice to have

## Status
- `status: needs triage` (gray) - Needs initial review
- `status: blocked` (red) - Blocked by another issue or external dependency
- `status: in progress` (yellow) - Currently being worked on
- `status: awaiting response` (purple) - Waiting for response from reporter

## Area
- `area: core` (teal) - Core SDK framework
- `area: plugins` (green) - Plugin system or specific plugins
- `area: testing` (blue) - Testing infrastructure
- `area: build` (brown) - Build system, CI/CD, tooling
- `area: docs` (light blue) - Documentation

## Special
- `good first issue` (green) - Good for newcomers
- `help wanted` (green) - Extra attention is needed
- `dependencies` (gray) - Dependency updates
- `automated` (gray) - Automated PRs (dependabot, etc.)
- `breaking change` (red) - Introduces breaking changes
- `needs changeset` (orange) - PR needs a changeset

## How to Apply Labels

### For Issues
1. **Type** - Every issue should have one type label
2. **Priority** - Assign based on urgency and impact
3. **Area** - Assign based on which package/component is affected
4. **Status** - Update as issue progresses

### For Pull Requests
1. **Type** - Based on the change type
2. **Area** - Which part of the codebase is affected
3. **Special** - `breaking change`, `needs changeset`, etc.

## Creating Labels

To create these labels in a new repository, use the GitHub CLI:

```bash
# Install GitHub CLI if needed: https://cli.github.com/

# Bug type
gh label create "bug" --description "Something isn't working" --color "d73a4a"

# Enhancement
gh label create "enhancement" --description "New feature or request" --color "0075ca"

# Documentation
gh label create "documentation" --description "Improvements or additions to documentation" --color "0075ca"

# Question
gh label create "question" --description "Further information is requested" --color "d876e3"

# Priority labels
gh label create "priority: critical" --description "Needs immediate attention" --color "b60205"
gh label create "priority: high" --description "Important, should be addressed soon" --color "ff9800"
gh label create "priority: medium" --description "Normal priority" --color "ffeb3b"
gh label create "priority: low" --description "Nice to have" --color "c5def5"

# Status labels
gh label create "status: needs triage" --description "Needs initial review" --color "ededed"
gh label create "status: blocked" --description "Blocked by another issue or external dependency" --color "d73a4a"
gh label create "status: in progress" --description "Currently being worked on" --color "fbca04"
gh label create "status: awaiting response" --description "Waiting for response from reporter" --color "d876e3"

# Area labels
gh label create "area: core" --description "Core SDK framework" --color "006b75"
gh label create "area: plugins" --description "Plugin system or specific plugins" --color "0e8a16"
gh label create "area: testing" --description "Testing infrastructure" --color "1d76db"
gh label create "area: build" --description "Build system, CI/CD, tooling" --color "795548"
gh label create "area: docs" --description "Documentation" --color "0075ca"

# Special labels
gh label create "good first issue" --description "Good for newcomers" --color "7057ff"
gh label create "help wanted" --description "Extra attention is needed" --color "008672"
gh label create "dependencies" --description "Dependency updates" --color "0366d6"
gh label create "automated" --description "Automated PRs" --color "ededed"
gh label create "breaking change" --description "Introduces breaking changes" --color "d73a4a"
gh label create "needs changeset" --description "PR needs a changeset" --color "ff9800"
```

