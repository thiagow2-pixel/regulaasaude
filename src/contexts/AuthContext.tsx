import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

export type UserRole = 'master_saas' | 'admin_municipal' | 'operacional' | 'posto_saude' | 'unidade' | 'enfermeiro';

export interface UserProfile {
  id: string;
  nome: string;
  email: string;
  role: UserRole;
  municipio_id: string | null;
  posto_id: string | null;
  unidade_id: string | null;
  primeiro_acesso: boolean;
  ativo: boolean;
  cpf: string | null;
  telefone: string | null;
  avatar_url: string | null;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  isMaster: boolean;
  isAdmin: boolean;
  isProfissional: boolean;
  isPostoSaude: boolean;
  isEnfermeiro: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = async (userId: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    if (!error && data) {
      setProfile(data as UserProfile);
    }
  };

  const refreshProfile = async () => {
    if (user) await fetchProfile(user.id);
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id).finally(() => setLoading(false));
      } else {
        setLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id);
      } else {
        setProfile(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error as Error | null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setProfile(null);
  };

  const isMaster = profile?.role === 'master_saas';
  const isAdmin = profile?.role === 'admin_municipal' || isMaster;
  const isProfissional = ['master_saas', 'admin_municipal', 'operacional', 'unidade', 'enfermeiro'].includes(profile?.role ?? '');
  const isPostoSaude = profile?.role === 'posto_saude';
  const isEnfermeiro = profile?.role === 'enfermeiro';

  return (
    <AuthContext.Provider value={{
      user, session, profile, loading,
      signIn, signOut, refreshProfile,
      isMaster, isAdmin, isProfissional, isPostoSaude, isEnfermeiro
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
