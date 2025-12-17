#!/bin/bash
# Create a GitHub milestone for SDK Kit
# Usage: ./scripts/create-milestone.sh "Milestone Title" "Description"
#
# Example:
#   ./scripts/create-milestone.sh "Phase 1: Foundation" "Build the core SDK framework"

set -e

# Check arguments
if [ $# -lt 2 ]; then
  echo "Error: Missing required arguments"
  echo ""
  echo "Usage: $0 <title> <description> [due-date]"
  echo ""
  echo "Examples:"
  echo "  $0 \"Phase 1: Foundation\" \"Build core SDK framework\""
  echo "  $0 \"Phase 2: Plugins\" \"Essential plugins\" \"2025-12-31\""
  exit 1
fi

TITLE="$1"
DESCRIPTION="$2"
DUE_DATE="${3:-}"

echo "Creating milestone: $TITLE"
echo "Description: $DESCRIPTION"
[ -n "$DUE_DATE" ] && echo "Due date: $DUE_DATE"
echo ""

# Build the gh command
CMD="gh api repos/lytics/sdk-kit/milestones --method POST --field title=\"$TITLE\" --field description=\"$DESCRIPTION\" --field state=\"open\""

# Add due date if provided
if [ -n "$DUE_DATE" ]; then
  CMD="$CMD --field due_on=\"${DUE_DATE}T00:00:00Z\""
fi

# Execute
eval $CMD > /tmp/milestone.json

# Extract milestone number and URL
MILESTONE_NUMBER=$(cat /tmp/milestone.json | grep -o '"number":[0-9]*' | head -1 | cut -d: -f2)
MILESTONE_URL=$(cat /tmp/milestone.json | grep -o '"html_url":"[^"]*"' | head -1 | cut -d'"' -f4)

echo "✅ Milestone created successfully!"
echo ""
echo "Milestone #$MILESTONE_NUMBER: $TITLE"
echo "URL: $MILESTONE_URL"
echo ""
echo "Next steps:"
echo "1. Create issues for this milestone"
echo "2. Assign issues to milestone using: gh issue edit <issue-number> --milestone \"$TITLE\""

