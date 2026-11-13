import { HabitoDTO, HabitoRespuestaDTO } from '../Dto/HabitoDTO';
import { GrupoInvitacionResponse } from '../Modelo/ApiModelos';
import { requireUserId, supabase, throwIfError } from '@/lib/supabase';
import { addDaysToDateKey, formatUserInstant, habitDateKey, normalizeTimeSettings, type UserTimeSettings } from '@/lib/userTime';

type Entry = { id: string; user_id: string; status: 'exito' | 'fallo'; comment: string | null; entry_date: string; created_at: string };
type HabitRow = { id: string; user_id: string; group_id: string | null; title: string; kind: 'hacer' | 'dejar'; archived: boolean; created_at: string; groups?: { id: string; name: string; description?: string } | null; habit_entries?: Entry[] };

function streaks(entries: Entry[], today: string) {
  const dates = new Set(entries.filter((e) => e.status === 'exito').map((e) => e.entry_date));
  let current = 0; let cursor = today;
  for (;;) { if (!dates.has(cursor)) break; current += 1; cursor = addDaysToDateKey(cursor, -1); }
  let best = 0; let run = 0; let previous: Date | null = null;
  for (const value of [...dates].sort()) { const date = new Date(`${value}T00:00:00Z`); run = previous && (date.getTime() - previous.getTime()) / 86400000 === 1 ? run + 1 : 1; best = Math.max(best, run); previous = date; }
  return { actual: current, mejor: best };
}

function progress(entries: Entry[], settings: UserTimeSettings) {
  const sorted = [...entries].sort((a, b) => b.entry_date.localeCompare(a.entry_date));
  const today = habitDateKey(new Date(), settings); const todayEntry = sorted.find((entry) => entry.entry_date === today); const successes = sorted.filter((entry) => entry.status === 'exito').length;
  return { rachas: streaks(sorted, today), registro_hoy: { completado: Boolean(todayEntry), estado: todayEntry?.status ?? null, comentario: todayEntry?.comment ?? null, fecha_local_usuario: today, puede_registrar: !todayEntry }, registros_recientes: sorted.slice(0, 15).map((entry) => ({ id: entry.id, fecha: entry.entry_date, hora: formatUserInstant(entry.created_at, settings), estado: entry.status, comentario: entry.comment })), tasa_exito: sorted.length ? Math.round((successes / sorted.length) * 100) : 0, total_exitos: successes, total_fallos: sorted.length - successes, total_registros: sorted.length };
}

async function loadUserTimeSettings(userId: string): Promise<UserTimeSettings> {
  const { data, error } = await supabase.from('profiles').select('timezone,day_cutoff_hour').eq('id', userId).single();
  throwIfError(error);
  return normalizeTimeSettings(data?.timezone, data?.day_cutoff_hour);
}

function localizeEntries(entries: Entry[], settings: UserTimeSettings): Entry[] {
  return entries.map((entry) => ({
    ...entry,
    // created_at es el instante UTC autoritativo. entry_date puede contener
    // la fecha UTC en registros antiguos y cruzar de día al convertir a Lima.
    entry_date: habitDateKey(entry.created_at, settings),
  }));
}

function basicHabit(row: HabitRow): HabitoRespuestaDTO {
  return { id: row.id, titulo: row.title, tipo: row.kind, archivado: row.archived, es_grupal: Boolean(row.group_id), ...(row.groups ? { grupo: { id: row.groups.id, nombre: row.groups.name } } : {}) };
}

export class HabitoDAO {
  async crearHabito(habito: HabitoDTO, token: string): Promise<HabitoRespuestaDTO> {
    if (!token) throw new Error('Token de autenticación requerido'); const userId = await requireUserId();
    const { data, error } = await supabase.from('habits').insert({ user_id: userId, group_id: habito.id_grupo ?? null, title: habito.titulo.trim(), kind: habito.tipo }).select('*, groups(id,name)').single();
    throwIfError(error); return basicHabit(data as HabitRow);
  }

  async listarHabitos(token: string): Promise<any[]> {
    if (!token) throw new Error('Token de autenticación requerido'); const userId = await requireUserId(); const settings = await loadUserTimeSettings(userId);
    const { data, error } = await supabase.from('habits').select('*, groups(id,name), habit_entries(id,user_id,status,comment,entry_date,created_at)').order('created_at', { ascending: false }); throwIfError(error);
    return ((data ?? []) as HabitRow[]).map((row) => ({ ...basicHabit(row), ...progress(localizeEntries((row.habit_entries ?? []).filter((entry) => entry.user_id === userId), settings), settings), fecha_creacion: row.created_at }));
  }

  async registrarProgreso(habitId: string, registro: { estado: 'exito' | 'fallo'; comentario?: string }, token: string): Promise<any> {
    if (!token) throw new Error('Token de autenticación requerido'); const userId = await requireUserId(); const settings = await loadUserTimeSettings(userId); const today = habitDateKey(new Date(), settings);
    // Corrige primero fechas heredadas que se guardaron usando el día UTC. De
    // lo contrario, su restricción única podría bloquear el registro local de hoy.
    const { data: previousEntries, error: previousError } = await supabase.from('habit_entries').select('*').eq('habit_id', habitId).eq('user_id', userId); throwIfError(previousError);
    const occupiedDates = new Set((previousEntries ?? []).map((entry: Entry) => entry.entry_date));
    for (const entry of (previousEntries ?? []) as Entry[]) {
      const localDate = habitDateKey(entry.created_at, settings);
      if (localDate !== entry.entry_date && !occupiedDates.has(localDate)) {
        const { error: repairError } = await supabase.from('habit_entries').update({ entry_date: localDate }).eq('id', entry.id); throwIfError(repairError);
        occupiedDates.delete(entry.entry_date); occupiedDates.add(localDate);
      }
    }
    const { data, error } = await supabase.from('habit_entries').upsert({ habit_id: habitId, user_id: userId, status: registro.estado, comment: registro.comentario?.trim() || null, entry_date: today }, { onConflict: 'habit_id,user_id,entry_date' }).select().single(); throwIfError(error);
    const { data: all, error: allError } = await supabase.from('habit_entries').select('*').eq('habit_id', habitId).eq('user_id', userId); throwIfError(allError);
    return { id: data.id, fecha: habitDateKey(data.created_at, settings), estado: data.status === 'exito' ? 'success' : 'fail', comentario: data.comment ?? undefined, rachas_usuario: streaks(localizeEntries((all ?? []) as Entry[], settings), today) };
  }

  async eliminarHabito(habitId: string, token: string): Promise<void> { if (!token) throw new Error('Token de autenticación requerido'); const { error } = await supabase.from('habits').delete().eq('id', habitId); throwIfError(error); }

  async editarHabito(habitId: string, titulo: string, token: string): Promise<HabitoRespuestaDTO> { if (!token) throw new Error('Token de autenticación requerido'); const { data, error } = await supabase.from('habits').update({ title: titulo.trim() }).eq('id', habitId).select('*, groups(id,name)').single(); throwIfError(error); return basicHabit(data as HabitRow); }

  async obtenerUsuario(token: string) { if (!token) throw new Error('Token de autenticación requerido'); const userId = await requireUserId(); const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single(); throwIfError(error); return { id: data.id, id_usuario: data.id, correo: data.email, nombre_completo: data.full_name, url_imagen: data.avatar_url, idioma: data.locale, zona_horaria: data.timezone, cierre_dia_hora: data.day_cutoff_hour }; }

  async obtenerHabitosGrupales(idGrupo: string, token: string): Promise<HabitoRespuestaDTO[]> { if (!token) throw new Error('Token de autenticación requerido'); const { data, error } = await supabase.from('habits').select('*, groups(id,name)').eq('group_id', idGrupo).order('created_at'); throwIfError(error); return ((data ?? []) as HabitRow[]).map(basicHabit); }

  async obtenerDetallesHabitoGrupal(idHabito: string, token: string): Promise<any> {
    if (!token) throw new Error('Token de autenticación requerido'); const userId = await requireUserId(); const settings = await loadUserTimeSettings(userId);
    const { data: habit, error } = await supabase.from('habits').select('*, groups(id,name,description), habit_entries(id,user_id,status,comment,entry_date,created_at)').eq('id', idHabito).single(); throwIfError(error); const row = habit as HabitRow;
    if (!row.group_id) throw new Error('El hábito no es grupal');
    const { data: members, error: membersError } = await supabase.from('group_members').select('user_id,role,profiles(id,full_name)').eq('group_id', row.group_id); throwIfError(membersError);
    const entries = localizeEntries(row.habit_entries ?? [], settings); const mapped = (members ?? []).map((member: any) => ({ id_usuario: member.user_id, nombre: member.profiles?.full_name || 'Usuario', rol: member.role, progreso: progress(entries.filter((entry) => entry.user_id === member.user_id), settings) })); const me = mapped.find((member: any) => member.id_usuario === userId);
    return { id: row.id, titulo: row.title, tipo: row.kind, es_grupal: true, archivado: row.archived, fecha_creacion: row.created_at, id_propietario: row.user_id, mi_progreso: me?.progreso ?? progress([], settings), mi_rol_en_grupo: me?.rol ?? 'miembro', progreso_miembros: mapped, grupo: { id: row.groups?.id, nombre: row.groups?.name, descripcion: row.groups?.description ?? null } };
  }

  async eliminarMiembroGrupo(idGrupo: string, idMiembro: string, token: string) { if (!token) throw new Error('Token de autenticación requerido'); const { error } = await supabase.from('group_members').delete().eq('group_id', idGrupo).eq('user_id', idMiembro); throwIfError(error); return { ok: true }; }

  async invitarMiembrosGrupo(idGrupo: string, emails: string[], token: string): Promise<GrupoInvitacionResponse> {
    if (!token) throw new Error('Token de autenticación requerido'); const userId = await requireUserId(); const rows = emails.map((email) => ({ group_id: idGrupo, email: email.trim().toLowerCase(), invited_by: userId, role: 'miembro' as const })); const { data, error } = await supabase.from('group_invites').insert(rows).select();
    if (error) return { invitaciones: [], errores: emails.map((correo) => ({ correo, error: error.message })), total_exitosas: 0, total_errores: emails.length };
    return { invitaciones: (data ?? []).map((invite: any) => ({ id: invite.id, token: invite.token, correo_invitado: invite.email, expira_en: invite.expires_at })), errores: [], total_exitosas: data?.length ?? 0, total_errores: 0 };
  }

  async salirDeGrupo(idGrupo: string, token: string) { if (!token) throw new Error('Token de autenticación requerido'); const userId = await requireUserId(); const { error } = await supabase.from('group_members').delete().eq('group_id', idGrupo).eq('user_id', userId); throwIfError(error); return { ok: true }; }

  async cambiarRolMiembro(idGrupo: string, idMiembro: string, nuevoRol: 'miembro' | 'administrador', token: string) { if (!token) throw new Error('Token de autenticación requerido'); const { error } = await supabase.from('group_members').update({ role: nuevoRol }).eq('group_id', idGrupo).eq('user_id', idMiembro); throwIfError(error); return { id_usuario: idMiembro, rol: nuevoRol, mensaje: 'Rol actualizado' }; }
}
