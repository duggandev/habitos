import { DetectTimezoneResponse, TimezoneDTO, UsuarioAjustesDTO } from '../Dto/AjustesDTO';
import { TimezoneModel } from '../Modelo/AjustesModelo';
import { requireUserId, supabase, throwIfError } from '@/lib/supabase';

const mapProfile = (row: any): UsuarioAjustesDTO => ({ id_usuario: row.id, correo: row.email, nombre_completo: row.full_name, url_imagen: row.avatar_url ?? '', idioma: row.locale, zona_horaria: row.timezone, cierre_dia_hora: row.day_cutoff_hour });

export class AjustesDAO {
  async obtenerZonasHorarias(token: string): Promise<TimezoneDTO[]> { if (!token) throw new Error('Token requerido'); return TimezoneModel.getAllTimezones(); }
  async detectarZonaHoraria(offsetMinutos: number, token: string): Promise<DetectTimezoneResponse> { if (!token) throw new Error('Token requerido'); return { suggested_timezone: TimezoneModel.detectTimezone(offsetMinutos), offset_minutes: offsetMinutos }; }
  async obtenerHoraLocal(token: string): Promise<string> { const profile = await this.obtenerAjustesUsuario(token); return new Intl.DateTimeFormat('es-PE', { dateStyle: 'short', timeStyle: 'medium', timeZone: profile.zona_horaria }).format(new Date()); }
  async obtenerAjustesUsuario(token: string): Promise<UsuarioAjustesDTO> { if (!token) throw new Error('Token requerido'); const userId = await requireUserId(); const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single(); throwIfError(error); return mapProfile(data); }
  async actualizarAjustesUsuario(token: string, ajustes: Partial<Pick<UsuarioAjustesDTO, 'zona_horaria' | 'idioma' | 'cierre_dia_hora'>>): Promise<UsuarioAjustesDTO> { if (!token) throw new Error('Token requerido'); const userId = await requireUserId(); const { data, error } = await supabase.from('profiles').update({ ...(ajustes.zona_horaria !== undefined && { timezone: ajustes.zona_horaria }), ...(ajustes.idioma !== undefined && { locale: ajustes.idioma }), ...(ajustes.cierre_dia_hora !== undefined && { day_cutoff_hour: ajustes.cierre_dia_hora }) }).eq('id', userId).select().single(); throwIfError(error); return mapProfile(data); }
}
