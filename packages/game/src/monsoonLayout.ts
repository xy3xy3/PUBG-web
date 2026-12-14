/** Shared writer for hand-built Monsoon landmarks. World allocates collision IDs. */
export type MonsoonLayout = {
  box(kind:string,x:number,z:number,w:number,d:number,h:number,elev?:number):void
  part(kind:string,x:number,y:number,z:number,w:number,h:number,d:number):void
  building(x:number,z:number,w:number,d:number,front:number,style?:'depot'|'lodge'|'station'|'store'|'barracks'|'works',levels?:number):void
  loot(x:number,z:number):void
  spawn(x:number,z:number):void
  vehicle(x:number,z:number):void
}
