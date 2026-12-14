import type { SavedBriefEntry as Project } from "./workspaceStore";

// Activation is deliberately ephemeral. A restored project always starts paused.
export class ScopeSession {
  private generation = 0;
  private listeners = new Set<() => void>();
  private state = { activeId: "", busy: false };
  snapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  private update(activeId = "", busy = false) {
    this.generation++;
    this.state = { activeId, busy };
    this.listeners.forEach(listener => listener());
  }

  suspend = () => this.update();

  edit(message: string, previous: string) {
    if (message.trim() !== previous.trim()) this.suspend();
  }

  async run(project: Project, task: () => Promise<Project>, save: (next: Project) => void) {
    this.update("", true);
    const token = this.generation;
    try {
      const next = await task();
      if (token !== this.generation) return false;
      const proposal = next.proposals[0];
      if (project.id !== next.id || proposal.projectId !== project.id) throw new Error("Project changed.");
      save(next);
      this.update(proposal.approval ? "" : proposal.proposalId);
      return true;
    } catch (error) {
      if (token !== this.generation) return false;
      this.suspend();
      throw error;
    }
  }
}
