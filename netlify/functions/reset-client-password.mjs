import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { resetPasswordHandler } from '../../infra/server/reset-password-handler.mjs';

export default async request => {
  const credentials=process.env.FIREBASE_ADMIN_CREDENTIALS;
  if(!credentials)return Response.json({error:'A recuperação assistida ainda não foi configurada no servidor.'},{status:503});
  try {
    const key=JSON.parse(credentials);
    if(key.project_id!=='sip-finance')throw Error('Projeto inesperado');
    const app=getApps().find(app=>app.name==='password-support')||initializeApp({credential:cert(key),projectId:'sip-finance'},'password-support');
    return await resetPasswordHandler({auth:getAuth(app),db:getFirestore(app)})(request);
  }catch{
    return Response.json({error:'Não foi possível recuperar o acesso. Consulte o proprietário.'},{status:503});
  }
};
