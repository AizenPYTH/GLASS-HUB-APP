import { supabase } from '@/lib/supabase/client';

import type { DisplayResolution } from './qr';

export async function resolveDisplayToken(token: string): Promise<DisplayResolution> {
  const { data, error } = await supabase.rpc('resolve_display_token', { p_token: token });
  if (error) throw error;
  const status = (data as { status?: string } | null)?.status;
  if (status === 'ok') return data as DisplayResolution;
  if (
    status === 'login_required' ||
    status === 'not_activated' ||
    status === 'forbidden' ||
    status === 'retired'
  ) {
    return { status };
  }
  return { status: 'invalid' };
}
