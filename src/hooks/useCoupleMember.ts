import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { COUPLE_ID, isSupabaseConfigured, supabase } from "../lib/supabase";

interface CoupleMemberState {
  isMember: boolean;
  loading: boolean;
  error: string | null;
}

export function useCoupleMember(user: User | null): CoupleMemberState {
  const [state, setState] = useState<CoupleMemberState>({
    isMember: false,
    loading: Boolean(user && isSupabaseConfigured),
    error: null,
  });

  useEffect(() => {
    if (!supabase || !user) {
      setState({
        isMember: false,
        loading: false,
        error: null,
      });
      return;
    }

    let isMounted = true;

    setState({
      isMember: false,
      loading: true,
      error: null,
    });

    supabase
      .from("couple_members")
      .select("couple_id,user_id")
      .eq("couple_id", COUPLE_ID)
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!isMounted) {
          return;
        }

        setState({
          isMember: Boolean(data),
          loading: false,
          error: error ? error.message : null,
        });
      });

    return () => {
      isMounted = false;
    };
  }, [user]);

  return state;
}
