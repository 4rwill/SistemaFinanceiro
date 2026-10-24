export function normalizeCode(value) {
  const normalized=String(value).replace(/[\s-]/g,'').toUpperCase();
  if(!/^[A-F0-9]{32}$/.test(normalized)) throw Error('Confira o código de ativação informado.');
  return normalized;
}
export async function codeDigest(value) {
  const data=new TextEncoder().encode(normalizeCode(value));
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256',data))].map(b=>b.toString(16).padStart(2,'0')).join('');
}
export function activationService(F) {
  const current=()=>{if(!F.auth.currentUser)throw Error('Entre na sua conta.');return F.auth.currentUser;};
  return {
    async generate(boundEmail='') {
      const user=current();
      const email=boundEmail.trim().toLowerCase();
      if(email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('Confira o e-mail do comprador.');
      const raw=[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,'0')).join('').toUpperCase();
      const hash=await codeDigest(raw);
      await F.setDoc(F.doc(F.db,'activationCodes',hash),{
        status:'available',createdAt:F.serverTimestamp(),createdBy:user.uid,boundEmail:email,
        usedAt:null,usedBy:null,cancelledAt:null,cancelledBy:null,
      });
      return raw.match(/.{8}/g).join('-');
    },
    async cancel(id) {
      const user=current();
      await F.updateDoc(F.doc(F.db,'activationCodes',id),{status:'cancelled',cancelledAt:F.serverTimestamp(),cancelledBy:user.uid});
    },
    async redeem(raw) {
      const user=current();
      if(!user.emailVerified)throw Error('Verifique seu e-mail em Minha conta antes de ativar o acesso.');
      const id=await codeDigest(raw);
      try {
        await F.runTransaction(F.db,async tx=>{
          const codeRef=F.doc(F.db,'activationCodes',id),licenseRef=F.doc(F.db,'licenses',user.uid);
          const code=await tx.get(codeRef),license=await tx.get(licenseRef);
          if(license.exists())throw Error(license.data().status==='active'?'Sua conta já está liberada. O código não foi utilizado.':'Sua conta está bloqueada. Entre em contato com o vendedor.');
          if(!code.exists()||code.data().status!=='available')throw Error('Código inválido, cancelado ou já utilizado.');
          const c=code.data();
          if(c.boundEmail && c.boundEmail!==user.email.toLowerCase())throw Error('Este código pertence a outro e-mail. Entre na conta usada na compra.');
          const eventId='activation-'+id;
          tx.update(codeRef,{status:'used',usedBy:user.uid,usedAt:F.serverTimestamp()});
          tx.set(licenseRef,{status:'active',createdAt:F.serverTimestamp(),createdBy:c.createdBy,
            updatedAt:F.serverTimestamp(),updatedBy:user.uid,revision:1,lastEventId:eventId});
          tx.set(F.doc(F.db,'licenseEvents',eventId),{targetUid:user.uid,action:'activate',previousStatus:null,newStatus:'active',
            actorUid:user.uid,createdAt:F.serverTimestamp(),revision:1,codeId:id});
        });
      }catch(error){
        if(error.code==='permission-denied')throw Error('Não foi possível usar este código. Confira o e-mail e consulte o vendedor se necessário.');
        throw error;
      }
    },
  };
}
