export function createWriteGate({initialLocked=false,waitMs=30000}={}) {
  let locked=initialLocked, active=0, drained=[]
  return {
    get locked(){return locked},
    enter() {
      if(locked) return null
      active++
      let done=false
      return () => { if(done)return;done=true;active--;if(active===0){for(const resolve of drained)resolve();drained=[]} }
    },
    async begin() {
      if(locked) throw new Error('reset already running')
      locked=true
      if(active) {
        let timer, waiter
        try { await Promise.race([new Promise(resolve=>{waiter=resolve;drained.push(resolve)}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('active writes did not finish')),waitMs)})]) }
        catch(e){locked=false;drained=drained.filter(x=>x!==waiter);throw e}
        finally{clearTimeout(timer)}
      }
      let done=false
      return () => {if(done)return;done=true;locked=false}
    }
  }
}
