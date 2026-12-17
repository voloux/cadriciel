export class WebRtcSfuRoomAdapter {
  readonly roomId: string;
  readonly sipEnabled: boolean;
  readonly turnFallbackEnabled: boolean;
  readonly #participants = new Map<
    string,
    { readonly participantId: string; readonly role: "human" | "agent-worker"; connected: boolean }
  >();
  #workerReconnectCount = 0;

  constructor(options: {
    readonly roomId: string;
    readonly sipEnabled?: boolean;
    readonly turnFallbackEnabled?: boolean;
  }) {
    this.roomId = options.roomId;
    this.sipEnabled = options.sipEnabled ?? false;
    this.turnFallbackEnabled = options.turnFallbackEnabled ?? true;
  }

  join(participantId: string, role: "human" | "agent-worker"): void {
    this.#participants.set(participantId, { participantId, role, connected: true });
  }

  simulateWorkerCrashAndReconnect(
    oldWorkerId: string,
    replacementWorkerId: string,
  ): { readonly humanCallPreserved: boolean; readonly reconnectCount: number } {
    const existing = this.#participants.get(oldWorkerId);
    if (existing?.role === "agent-worker") {
      this.#participants.delete(oldWorkerId);
    }
    this.#participants.set(replacementWorkerId, {
      participantId: replacementWorkerId,
      role: "agent-worker",
      connected: true,
    });
    this.#workerReconnectCount += 1;
    const humanConnected = [...this.#participants.values()].some(
      (participant) => participant.role === "human" && participant.connected,
    );
    return { humanCallPreserved: humanConnected, reconnectCount: this.#workerReconnectCount };
  }

  listConnectedParticipants(): ReadonlyArray<{
    readonly participantId: string;
    readonly role: "human" | "agent-worker";
  }> {
    return [...this.#participants.values()]
      .filter((participant) => participant.connected)
      .map((participant) => ({ participantId: participant.participantId, role: participant.role }));
  }
}
