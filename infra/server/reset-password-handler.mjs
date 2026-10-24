export function resetPasswordHandler({auth,db,now=()=>Date.now()}) {
  const response=(status,error)=>Response.json(error?{error}:{ok:true},{status,headers:{'Cache-Control':'no-store'}});
  return async request=>{
    if(request.method!=='POST')return response(405,'Método não permitido.');
    const origin=request.headers.get('origin');
    if(origin&&origin!==new URL(request.url).origin)return response(403,'Origem não permitida.');
    const bearer=request.headers.get('authorization')?.match(/^Bearer (\S+)$/)?.[1];
    if(!bearer)return response(401,'Entre novamente para continuar.');
    let actor;
    try{actor=await auth.verifyIdToken(bearer,true);}catch{return response(401,'Sessão inválida. Entre novamente.');}
    try {
      const actorRole=await db.doc(`admins/${actor.uid}`).get();
      if(!actorRole.exists||!['owner','seller'].includes(actorRole.data().role))return response(403,'Sem permissão para recuperar contas.');
      const text=await request.text();if(text.length>1024)return response(400,'Solicitação inválida.');
      let body;try{body=JSON.parse(text);}catch{return response(400,'Solicitação inválida.');}
      const uid=body.targetUid;
      if(typeof uid!=='string'||!uid||uid.length>128||uid.includes('/')||Object.keys(body).some(key=>key!=='targetUid'))return response(400,'Selecione um cliente válido.');
      if(uid===actor.uid)return response(403,'Use Minha conta para alterar a sua senha.');
      const targetRole=await db.doc(`admins/${uid}`).get();
      if(targetRole.exists)return response(403,'A recuperação assistida é exclusiva para clientes.');
      const client=await auth.getUser(uid);
      if(!client.providerData.some(provider=>provider.providerId==='password'))return response(400,'Essa conta usa login social. Oriente o cliente a entrar pelo Google.');
      const stamp=now(),audit=db.collection('passwordResetEvents').doc();
      await db.runTransaction(async tx=>{
        const throttle=db.doc(`passwordResetLimits/${uid}`),previous=await tx.get(throttle);
        if(previous.exists&&stamp-previous.data().requestedAt<60000)throw Object.assign(Error('Aguarde um minuto antes de redefinir esta conta novamente.'),{status:429});
        tx.set(throttle,{requestedAt:stamp,actorUid:actor.uid});
        tx.set(audit,{actorUid:actor.uid,targetUid:uid,requestedAt:stamp,status:'requested'});
      });
      try {
        await auth.updateUser(uid,{password:'a123456'});
        await auth.revokeRefreshTokens(uid);
        await audit.update({status:'completed',completedAt:now()});
      }catch(error){await audit.update({status:'failed',failedAt:now()});throw error;}
      return response(200);
    }catch(error){return response(error.status||500,error.status?error.message:'Não foi possível concluir a redefinição. Atualize e consulte o proprietário.');}
  };
}
