// Private browser rooms have a separate socket and namespace from Arena.
// Routing metadata is never forwarded from untrusted client fields.
export type PeerSignal =
  | {kind:'offer'|'answer'; sdp:string}
  | {kind:'ice'; candidate:RTCIceCandidateInit}
  | {kind:'relay'; data:string}
  | {kind:'fallback'}

export type PeerClientPacket =
  | {kind:'host'}
  | {kind:'join'; code:string}
  | {kind:'kick'; to:string}
  | (PeerSignal & {to:string})

export type PeerServerPacket =
  | {kind:'ready'; code:string; id:string}
  | {kind:'joined'|'left'; id:string}
  | {kind:'error'; message:string}
  | (PeerSignal & {from:string})
