import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../../lib/supabase';
import type { Profile, UserRole } from '../../types/database';

interface AuthState {
  user: User | null;
  profile: Profile | null;
  role: UserRole;
  isSuperAdmin: boolean;
  isAdmin: boolean;
  canManageContent: boolean;
  canAccessAdminPanel: boolean;
  loading: boolean;
  isPasswordRecovery: boolean;
  refreshProfile: () => Promise<void>;
  clearPasswordRecovery: () => void;
}

const AuthContext = createContext<AuthState>({
  user: null,
  profile: null,
  role: 'learner',
  isSuperAdmin: false,
  isAdmin: false,
  canManageContent: false,
  canAccessAdminPanel: false,
  loading: true,
  isPasswordRecovery: false,
  refreshProfile: async () => {},
  clearPasswordRecovery: () => {},
});

export const useAuth = () => useContext(AuthContext);

async function fetchProfileForUser(userId: string): Promise<Profile | null> {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    if (error || !data) return null;
    return data as Profile;
  } catch {
    return null;
  }
}

function resolveRole(profile: Profile | null): UserRole {
  if (!profile) return 'learner';
  if (profile.role === 'super_admin' || profile.role === 'superadmin') return 'super_admin';
  if (profile.role === 'main_admin' || profile.role === 'admin') return 'main_admin';
  if (profile.role === 'content_creator') return 'content_creator';
  if (profile.role === 'moderator') return 'moderator';
  if (profile.is_admin === true) return 'super_admin';
  return 'learner';
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(
    () => sessionStorage.getItem('isPasswordRecovery') === 'true'
  );
  const initialized = useRef(false);

  const refreshProfile = async () => {
    if (!user) return;
    const p = await fetchProfileForUser(user.id);
    setProfile(p);
  };

  const clearPasswordRecovery = () => {
    sessionStorage.removeItem('isPasswordRecovery');
    setIsPasswordRecovery(false);
  };

  useEffect(() => {
    const init = async () => {
      try {
        const sessionPromise = supabase.auth.getSession();
        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Auth session check timed out')), 4000)
        );
        const { data, error } = await Promise.race([sessionPromise, timeoutPromise]);
        if (!error && data?.session?.user) {
          const currentUser = data.session.user;
          setUser(currentUser);
          const p = await fetchProfileForUser(currentUser.id);
          setProfile(p);
        } else {
          setUser(null);
          setProfile(null);
        }
      } catch (err) {
        console.warn('Auth init warning:', err);
        setUser(null);
        setProfile(null);
      } finally {
        setLoading(false);
      }
    };

    if (!initialized.current) {
      initialized.current = true;
      init();
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (
        (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'PASSWORD_RECOVERY') &&
        session?.user
      ) {
        setUser(session.user);
        const p = await fetchProfileForUser(session.user.id);
        setProfile(p);
        setLoading(false);

        if (event === 'PASSWORD_RECOVERY') {
          sessionStorage.setItem('isPasswordRecovery', 'true');
          setIsPasswordRecovery(true);
        }
      } else if (event === 'SIGNED_OUT') {
        setUser(null);
        setProfile(null);
        setLoading(false);
        sessionStorage.removeItem('isPasswordRecovery');
        setIsPasswordRecovery(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const role = resolveRole(profile);
  const isSuperAdmin = role === 'super_admin';
  const isAdmin = role === 'super_admin' || role === 'main_admin';
  const canManageContent =
    role === 'super_admin' || role === 'main_admin' || role === 'content_creator';
  const canAccessAdminPanel = canManageContent || role === 'moderator';

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        role,
        isSuperAdmin,
        isAdmin,
        canManageContent,
        canAccessAdminPanel,
        loading,
        isPasswordRecovery,
        refreshProfile,
        clearPasswordRecovery,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
