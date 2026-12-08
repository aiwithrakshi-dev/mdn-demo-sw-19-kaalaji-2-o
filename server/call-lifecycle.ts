/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
export type CallFinalizationState = {
  callStatus: string;
  seniorStatus: string;
  callsConsent: boolean;
  recordingsConsent: boolean;
  pausedUntil: Date | null;
  now: Date;
};

export type SeniorCallState = Omit<CallFinalizationState, "callStatus">;

export function canStartCall(state: SeniorCallState): boolean {
  const pauseExpired = !state.pausedUntil || state.pausedUntil <= state.now;
  return (
    state.seniorStatus === "active" &&
    state.callsConsent &&
    state.recordingsConsent &&
    pauseExpired
  );
}

/** A routine check-in may be derived only from an eligible active call. */
export function canFinalizeCall(state: CallFinalizationState): boolean {
  return state.callStatus === "active" && canStartCall(state);
}
