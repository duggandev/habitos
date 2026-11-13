import { GrupoDTO, GrupoRespuestaDTO, HabitoGrupalDTO, InvitacionGrupoDTO, InvitacionRespuestaDTO, MiembroGrupoDTO } from '../Dto/GrupoDTO';
import { HabitoRespuestaDTO } from '../Dto/HabitoDTO';
import { requireUserId, supabase, throwIfError } from '@/lib/supabase';

const requireToken = (token: string) => { if (!token) throw new Error('Token de autenticación requerido'); };
const mapInvite = (row: any): InvitacionRespuestaDTO & Record<string, any> => ({ id: row.id, id_grupo: row.group_id, correo: row.email, correo_invitado: row.email, rol: row.role, estado: row.status, fecha_invitacion: row.created_at, fecha_creacion: row.created_at, fecha_respuesta: row.responded_at ?? undefined, expira_en: row.expires_at, token: row.token });
const mapGroup = (row: any, userId?: string): GrupoRespuestaDTO => ({ id: row.id, nombre: row.name, descripcion: row.description, id_creador: row.owner_id, fecha_creacion: row.created_at, soy_rol: row.group_members?.find((member: any) => member.user_id === userId)?.role ?? null });

export class GrupoDAO {
  async crearGrupo(grupo: GrupoDTO, token: string): Promise<GrupoRespuestaDTO> {
    requireToken(token); const userId = await requireUserId();
    const { data, error } = await supabase.from('groups').insert({ owner_id: userId, name: grupo.nombre.trim(), description: grupo.descripcion?.trim() || '' }).select().single(); throwIfError(error); return mapGroup(data, userId);
  }

  async obtenerGrupos(token: string): Promise<GrupoRespuestaDTO[]> {
    requireToken(token); const userId = await requireUserId();
    const { data, error } = await supabase.from('groups').select('*, group_members(user_id,role)').order('created_at', { ascending: false }); throwIfError(error); return (data ?? []).map((row) => mapGroup(row, userId));
  }

  async obtenerGrupo(idGrupo: string, token: string): Promise<GrupoRespuestaDTO> {
    requireToken(token); const userId = await requireUserId(); const { data, error } = await supabase.from('groups').select('*, group_members(user_id,role)').eq('id', idGrupo).single(); throwIfError(error); return mapGroup(data, userId);
  }

  async crearHabitoGrupal(idGrupo: string, habito: HabitoGrupalDTO, token: string): Promise<HabitoRespuestaDTO> {
    requireToken(token); const userId = await requireUserId(); const { data, error } = await supabase.from('habits').insert({ user_id: userId, group_id: idGrupo, title: habito.titulo.trim(), kind: habito.tipo }).select('*, groups(id,name)').single(); throwIfError(error);
    return { id: data.id, titulo: data.title, tipo: data.kind, archivado: data.archived, es_grupal: true, grupo: { id: data.groups.id, nombre: data.groups.name } };
  }

  async obtenerHabitosGrupales(idGrupo: string, token: string): Promise<HabitoRespuestaDTO[]> {
    requireToken(token); const { data, error } = await supabase.from('habits').select('*').eq('group_id', idGrupo).order('created_at'); throwIfError(error); return (data ?? []).map((row) => ({ id: row.id, titulo: row.title, tipo: row.kind, archivado: row.archived, es_grupal: true }));
  }

  async invitarUsuario(idGrupo: string, invitacion: InvitacionGrupoDTO, token: string): Promise<InvitacionRespuestaDTO> {
    requireToken(token); const userId = await requireUserId(); const { data, error } = await supabase.from('group_invites').insert({ group_id: idGrupo, email: invitacion.correo.trim().toLowerCase(), role: invitacion.rol ?? 'miembro', invited_by: userId }).select().single(); throwIfError(error); return mapInvite(data);
  }

  async invitarUsuariosLote(idGrupo: string, invitaciones: { correo: string; rol?: 'miembro' | 'administrador' }[], token: string): Promise<any> {
    requireToken(token); const userId = await requireUserId(); const rows = invitaciones.map((item) => ({ group_id: idGrupo, email: item.correo.trim().toLowerCase(), role: item.rol ?? 'miembro', invited_by: userId })); const { data, error } = await supabase.from('group_invites').insert(rows).select(); throwIfError(error); return { invitaciones: (data ?? []).map(mapInvite), total_exitosas: data?.length ?? 0, total_errores: 0, errores: [] };
  }

  async obtenerInvitaciones(idGrupo: string, token: string): Promise<InvitacionRespuestaDTO[]> { requireToken(token); const { data, error } = await supabase.from('group_invites').select('*').eq('group_id', idGrupo).order('created_at', { ascending: false }); throwIfError(error); return (data ?? []).map(mapInvite); }
  async obtenerMisInvitaciones(token: string): Promise<InvitacionRespuestaDTO[]> { requireToken(token); const { data, error } = await supabase.from('group_invites').select('*').eq('status', 'pendiente').order('created_at', { ascending: false }); throwIfError(error); return (data ?? []).map(mapInvite); }

  async responderInvitacion(idInvitacion: string, aceptar: boolean, token: string): Promise<InvitacionRespuestaDTO> {
    requireToken(token); const { data: invite, error: findError } = await supabase.from('group_invites').select('*').eq('id', idInvitacion).single(); throwIfError(findError);
    const { error } = await supabase.rpc(aceptar ? 'accept_group_invite' : 'reject_group_invite', { invite_token: invite.token }); throwIfError(error);
    return mapInvite({ ...invite, status: aceptar ? 'aceptada' : 'rechazada', responded_at: new Date().toISOString() });
  }

  async obtenerMiembrosGrupo(idGrupo: string, token: string): Promise<MiembroGrupoDTO[]> {
    requireToken(token); const { data, error } = await supabase.from('group_members').select('*, profiles(id,email,full_name,avatar_url)').eq('group_id', idGrupo).order('joined_at'); throwIfError(error);
    return (data ?? []).map((row: any) => ({ id: row.id, id_usuario: row.user_id, id_grupo: row.group_id, nombre_usuario: row.profiles?.full_name || 'Usuario', correo_usuario: row.profiles?.email || '', url_imagen: row.profiles?.avatar_url ?? undefined, rol: row.role, fecha_union: row.joined_at }));
  }

  async verificarInvitacionPorToken(tokenInvitacion: string, authToken: string): Promise<any> { requireToken(authToken); const { data, error } = await supabase.from('group_invites').select('*, groups(id,name,description)').eq('token', tokenInvitacion).single(); throwIfError(error); return { ...mapInvite(data), grupo: data.groups, valida: data.status === 'pendiente' && new Date(data.expires_at) > new Date() }; }
  async aceptarInvitacionPorToken(tokenInvitacion: string, authToken: string): Promise<any> { requireToken(authToken); const { data, error } = await supabase.rpc('accept_group_invite', { invite_token: tokenInvitacion }); throwIfError(error); return data; }
  async rechazarInvitacionPorToken(tokenInvitacion: string, authToken: string): Promise<any> { requireToken(authToken); const { data, error } = await supabase.rpc('reject_group_invite', { invite_token: tokenInvitacion }); throwIfError(error); return data; }
  async invitarMiembroGrupo(idGrupo: string, email: string, token: string): Promise<any> { return this.invitarUsuario(idGrupo, { correo: email }, token); }

  async eliminarMiembroGrupo(idGrupo: string, idMiembro: string, token: string): Promise<any> { requireToken(token); const { error } = await supabase.from('group_members').delete().eq('group_id', idGrupo).eq('user_id', idMiembro); throwIfError(error); return { ok: true }; }
  async actualizarGrupo(idGrupo: string, datos: { nombre?: string; descripcion?: string }, token: string): Promise<any> { requireToken(token); const values: Record<string, string> = {}; if (datos.nombre) values.name = datos.nombre.trim(); if (datos.descripcion !== undefined) values.description = datos.descripcion.trim(); const { data, error } = await supabase.from('groups').update(values).eq('id', idGrupo).select().single(); throwIfError(error); return mapGroup(data); }
  async eliminarGrupo(idGrupo: string, token: string): Promise<any> { requireToken(token); const { error } = await supabase.from('groups').delete().eq('id', idGrupo); throwIfError(error); return { ok: true }; }
}
