export function trackAsync(req,res){
 req._cymAsync=(req._cymAsync||0)+1
 let finished=false
 return ()=>{if(finished)return;finished=true;req._cymAsync--;if(res.destroyed&&req._cymAsync===0)req._cymReleaseWrite?.()}
}
