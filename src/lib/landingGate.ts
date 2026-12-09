let allowWorkspaceEntry = false;

export function grantWorkspaceEntry(): void {
  allowWorkspaceEntry = true;
}

export function hasWorkspaceEntry(): boolean {
  return allowWorkspaceEntry;
}
