import { useMutation,useQuery,useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { callEdgeFunction } from '@/lib/edge-functions';
import type { Tables } from '@/integrations/supabase/types';
export { CONTENT_PRICES } from '../../supabase/functions/_shared/contentPlan';
export type { TranscriptSegment,ContentOutputs,ContentClip } from '../../supabase/functions/_shared/contentPlan';
export type ContentProject=Tables<'content_projects'>;
export function useContentProjects(page=0) {
 const {user}=useAuth();
 return useQuery({queryKey:['content-projects',user?.id,page],enabled:!!user,queryFn:async()=>{
  const r=await supabase.from('content_projects').select('id,title,duration,brand_id,created_at,source_path,source_asset_id,pause_reason',{count:'exact'}).eq('user_id',user!.id).order('created_at',{ascending:false}).order('id').range(page*12,page*12+11);if(r.error)throw r.error;return r;
 }});
}
export function useContentProject(id:string|null) {
 const {user}=useAuth();return useQuery({queryKey:['content-project',id,user?.id],enabled:!!id&&!!user,queryFn:async()=>{
  const r=await supabase.from('content_projects').select('*').eq('id',id!).eq('user_id',user!.id).single();if(r.error)throw r.error;return r.data;
 }});
}
export function useContentOperation(id:string|null) {
 const {user}=useAuth();const qc=useQueryClient();return useQuery({queryKey:['content-operation',id,user?.id],enabled:!!id&&!!user,refetchInterval:q=>q.state.data?.status==='running'?3000:false,queryFn:async()=>{
  const data=await callEdgeFunction('content-studio',{action:'status',operation_id:id}) as Tables<'content_operations'>;
  if(data.status!=='running'){for(const key of ['content-project','content-projects','campaign-assets','campaigns','profile'])qc.invalidateQueries({queryKey:[key]});}return data;
 }});
}
export function useContentAction(){const qc=useQueryClient();return useMutation({mutationFn:(body:Record<string,unknown>)=>callEdgeFunction('content-studio',body),onSuccess:()=>{for(const key of ['content-projects','content-project','brand-brains','campaigns'])qc.invalidateQueries({queryKey:[key]});}});}
