// Local game item IDs, not display names. Keep the class variants distinct:
// the practice UI can translate a stand-in, but saved kits and pickups cannot.
const optics=['dot','holo','scope2','scope3','scope4','scope']
const tips=['suppressor','compensator','brake','shroud']
const grips=['grip','thumb','half','tilted','light']
const mags=['quick','combo','extended']
// Custom two-slot rule, independent of the general family fallback.
const twoSlots=new Set([...mags,'stock','heavy'])

// Explicitly opt in each item. Adding another catalog entry with a familiar
// socket or group must not change these models' saved-loadout validation.
const profiles=new Map<string,ReadonlySet<string>>([
  // Deliberately separate slot pools for the four Riftfall supply rewards.
  ['aurora',new Set([...optics,'scope8','cheek','quickSR','comboSR','extendedSR','suppressorSR','compensatorSR','shroudSR'])],
  ['onyx',new Set([...optics,'scope8'])],
  ['ember',new Set([...optics,'suppressor',...mags])],
  ['iris',new Set([...optics,...tips,...mags])],
  ['storm',twoSlots],['atlas',twoSlots],
  ['pulse',new Set([...optics,...tips,...grips,'stock','heavy',...mags])],
  ['forge',new Set([...optics,...tips,...grips,...mags])],
  ['prism',new Set([...optics,'scope8',...tips,...mags,'suppressorSR','compensatorSR','shroudSR','quickSR','comboSR','extendedSR'])]
])
export const kitProfile=(id:string)=>profiles.get(id)
export const twoSlotKit=(id:string)=>kitProfile(id)===twoSlots
