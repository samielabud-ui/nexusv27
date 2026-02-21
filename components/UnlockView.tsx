
import React, { useState } from 'react';
import { auth, db } from '../lib/firebase';
import { 
  doc, 
  getDocs, 
  collection, 
  query, 
  where, 
  runTransaction,
  serverTimestamp 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const UnlockView: React.FC = () => {
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleValidateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const user = auth.currentUser;
    if (!user) return;

    try {
      setLoading(true);
      setError('');

      const cleanedCode = inviteCode.trim().toUpperCase();

      if (!cleanedCode.startsWith("NEXUS-")) {
        throw new Error("Formato inválido. O código deve começar com NEXUS-");
      }

      const q = query(
        collection(db, "invites"),
        where("code", "==", cleanedCode)
      );

      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        throw new Error("Código de convite inválido ou inexistente.");
      }

      const inviteDoc = querySnapshot.docs[0];
      const inviteData = inviteDoc.data();

      if (inviteData.used) {
        throw new Error("Este código já foi utilizado.");
      }

      // Transação para garantir atomicidade
      await runTransaction(db, async (transaction) => {
        const inviteRef = doc(db, "invites", inviteDoc.id);
        const userRef = doc(db, "users", user.uid);
        
        const inviteSnap = await transaction.get(inviteRef);
        if (!inviteSnap.exists() || inviteSnap.data().used) {
          throw new Error("Convite não disponível.");
        }

        // Atualizar convite
        transaction.update(inviteRef, {
          used: true,
          usedBy: user.uid,
          usedAt: serverTimestamp()
        });

        // Liberar acesso ao usuário
        transaction.update(userRef, {
          accessGranted: true,
          isPremium: true, // Opcional: convites dão premium por padrão no Nexus
          plan: 'premium'
        });
      });

    } catch (err: any) {
      setError(err.message || 'Erro ao validar convite.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-nexus-bg p-6">
      <div className="w-full max-w-md bg-nexus-card border border-nexus-border rounded-[2.5rem] p-10 shadow-2xl text-center">
        <div className="w-20 h-20 bg-sky-600/10 rounded-3xl flex items-center justify-center mx-auto mb-8 border border-sky-500/20">
          <svg className="w-10 h-10 text-sky-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
          </svg>
        </div>

        <h2 className="text-3xl font-black text-nexus-text-title tracking-tight mb-4 italic">Acesso Restrito</h2>
        <p className="text-nexus-text-sec text-sm leading-relaxed mb-10">
          O NexusBQ é uma rede médica exclusiva. Para desbloquear sua conta, insira o código de convite enviado por um membro.
        </p>

        <form onSubmit={handleValidateInvite} className="space-y-6">
          <div className="space-y-2">
            <label className="text-[10px] font-black text-nexus-text-label uppercase tracking-[0.2em]">Código de Convite</label>
            <input 
              autoFocus
              type="text" 
              placeholder="NEXUS-XXXXXX"
              className="w-full bg-nexus-surface border border-nexus-border text-white text-center font-mono text-xl py-5 rounded-2xl focus:border-sky-500 outline-none uppercase tracking-widest transition-all"
              value={inviteCode}
              onChange={e => setInviteCode(e.target.value.toUpperCase())}
            />
          </div>
          
          {error && (
            <div className="bg-rose-500/10 border border-rose-500/20 p-4 rounded-2xl">
              <p className="text-rose-400 text-xs font-bold uppercase tracking-widest">{error}</p>
            </div>
          )}

          <button 
            type="submit"
            disabled={loading || !inviteCode}
            className="w-full bg-sky-600 hover:bg-sky-500 text-white font-black py-5 rounded-2xl text-sm uppercase tracking-widest transition-all shadow-xl shadow-sky-600/20 disabled:opacity-50 disabled:shadow-none"
          >
            {loading ? "Validando..." : "Desbloquear Acesso"}
          </button>
        </form>

        <div className="mt-10 pt-8 border-t border-nexus-border/50">
          <button 
            onClick={() => auth.signOut()}
            className="text-xs text-nexus-text-label font-bold uppercase tracking-widest hover:text-white transition-colors"
          >
            Sair da Conta
          </button>
        </div>
      </div>
    </div>
  );
};

export default UnlockView;
