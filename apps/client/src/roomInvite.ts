export function inviteCode(text:string){
  const raw=text.trim()
  const token=raw.includes('#')?new URLSearchParams(raw.slice(raw.indexOf('#')+1)).get('join'):raw
  const normalized=token?.toUpperCase()??''
  return /^[A-Z0-9]{6}$/.test(normalized)?normalized:''
}

export function peerInviteCode(text:string){
  const raw=text.trim()
  const token=raw.includes('#')?new URLSearchParams(raw.slice(raw.indexOf('#')+1)).get('peer'):raw
  return token&&/^[A-Za-z0-9_-]{16}$/.test(token)?token:''
}
