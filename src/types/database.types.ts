/**
 * Tipi del database Voyago (scritti a mano, allineati alle migration in
 * `supabase/migrations`). In alternativa si possono rigenerare con:
 *   supabase gen types typescript --project-id <ref> --schema public
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type StopCategory =
  | 'sightseeing'
  | 'food'
  | 'lodging'
  | 'transport'
  | 'activity'
  | 'shopping'
  | 'nature'
  | 'nightlife'
  | 'culture'
  | 'relax'
  | 'other';

export type AttachmentType = 'photo' | 'document';

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string | null;
          geocoding_enabled: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name?: string | null;
          geocoding_enabled?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string | null;
          geocoding_enabled?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      trips: {
        Row: {
          id: string;
          user_id: string;
          nome: string;
          destinazione: string | null;
          data_inizio: string | null;
          data_fine: string | null;
          immagine_copertina: string | null;
          note: string | null;
          geocoding_enabled: boolean | null;
          valuta: string;
          is_archived: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          nome: string;
          destinazione?: string | null;
          data_inizio?: string | null;
          data_fine?: string | null;
          immagine_copertina?: string | null;
          note?: string | null;
          geocoding_enabled?: boolean | null;
          valuta?: string;
          is_archived?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          nome?: string;
          destinazione?: string | null;
          data_inizio?: string | null;
          data_fine?: string | null;
          immagine_copertina?: string | null;
          note?: string | null;
          geocoding_enabled?: boolean | null;
          valuta?: string;
          is_archived?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      days: {
        Row: {
          id: string;
          trip_id: string;
          user_id: string;
          data: string | null;
          ordine: number;
          note_del_giorno: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          trip_id: string;
          user_id?: string;
          data?: string | null;
          ordine?: number;
          note_del_giorno?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          trip_id?: string;
          user_id?: string;
          data?: string | null;
          ordine?: number;
          note_del_giorno?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'days_trip_id_fkey';
            columns: ['trip_id'];
            isOneToOne: false;
            referencedRelation: 'trips';
            referencedColumns: ['id'];
          },
        ];
      };
      stops: {
        Row: {
          id: string;
          day_id: string;
          user_id: string;
          ordine: number;
          luogo_di_interesse: string | null;
          attivita: string | null;
          ora: string | null;
          durata_minuti: number | null;
          costo: number | null;
          indirizzo: string | null;
          lat: number | null;
          lng: number | null;
          distanza_dal_precedente_km: number | null;
          durata_tragitto_min: number | null;
          categoria: StopCategory;
          note: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          day_id: string;
          user_id?: string;
          ordine?: number;
          luogo_di_interesse?: string | null;
          attivita?: string | null;
          ora?: string | null;
          durata_minuti?: number | null;
          costo?: number | null;
          indirizzo?: string | null;
          lat?: number | null;
          lng?: number | null;
          distanza_dal_precedente_km?: number | null;
          durata_tragitto_min?: number | null;
          categoria?: StopCategory;
          note?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          day_id?: string;
          user_id?: string;
          ordine?: number;
          luogo_di_interesse?: string | null;
          attivita?: string | null;
          ora?: string | null;
          durata_minuti?: number | null;
          costo?: number | null;
          indirizzo?: string | null;
          lat?: number | null;
          lng?: number | null;
          distanza_dal_precedente_km?: number | null;
          durata_tragitto_min?: number | null;
          categoria?: StopCategory;
          note?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'stops_day_id_fkey';
            columns: ['day_id'];
            isOneToOne: false;
            referencedRelation: 'days';
            referencedColumns: ['id'];
          },
        ];
      };
      attachments: {
        Row: {
          id: string;
          stop_id: string;
          user_id: string;
          tipo: AttachmentType;
          file_url: string;
          file_path: string | null;
          nome: string | null;
          mime_type: string | null;
          size_bytes: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          stop_id: string;
          user_id?: string;
          tipo?: AttachmentType;
          file_url: string;
          file_path?: string | null;
          nome?: string | null;
          mime_type?: string | null;
          size_bytes?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          stop_id?: string;
          user_id?: string;
          tipo?: AttachmentType;
          file_url?: string;
          file_path?: string | null;
          nome?: string | null;
          mime_type?: string | null;
          size_bytes?: number | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'attachments_stop_id_fkey';
            columns: ['stop_id'];
            isOneToOne: false;
            referencedRelation: 'stops';
            referencedColumns: ['id'];
          },
        ];
      };
      checklists: {
        Row: {
          id: string;
          trip_id: string;
          user_id: string;
          nome: string;
          ordine: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          trip_id: string;
          user_id?: string;
          nome?: string;
          ordine?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          trip_id?: string;
          user_id?: string;
          nome?: string;
          ordine?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'checklists_trip_id_fkey';
            columns: ['trip_id'];
            isOneToOne: false;
            referencedRelation: 'trips';
            referencedColumns: ['id'];
          },
        ];
      };
      checklist_items: {
        Row: {
          id: string;
          trip_id: string;
          checklist_id: string | null;
          user_id: string;
          testo: string;
          completato: boolean;
          categoria: string | null;
          ordine: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          trip_id: string;
          checklist_id?: string | null;
          user_id?: string;
          testo: string;
          completato?: boolean;
          categoria?: string | null;
          ordine?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          trip_id?: string;
          checklist_id?: string | null;
          user_id?: string;
          testo?: string;
          completato?: boolean;
          categoria?: string | null;
          ordine?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'checklist_items_trip_id_fkey';
            columns: ['trip_id'];
            isOneToOne: false;
            referencedRelation: 'trips';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'checklist_items_checklist_id_fkey';
            columns: ['checklist_id'];
            isOneToOne: false;
            referencedRelation: 'checklists';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      duplicate_trip: {
        Args: { p_trip_id: string };
        Returns: string;
      };
      delete_user: {
        Args: Record<string, never>;
        Returns: undefined;
      };
    };
    Enums: {
      stop_category: StopCategory;
      attachment_type: AttachmentType;
    };
    CompositeTypes: Record<string, never>;
  };
}

// --- Alias di comodo -------------------------------------------------------
type Tables = Database['public']['Tables'];

export type Profile = Tables['profiles']['Row'];
export type Trip = Tables['trips']['Row'];
export type Day = Tables['days']['Row'];
export type Stop = Tables['stops']['Row'];
export type Attachment = Tables['attachments']['Row'];
export type Checklist = Tables['checklists']['Row'];
export type ChecklistInsert = Tables['checklists']['Insert'];
export type ChecklistItem = Tables['checklist_items']['Row'];

export type TripInsert = Tables['trips']['Insert'];
export type TripUpdate = Tables['trips']['Update'];
export type DayInsert = Tables['days']['Insert'];
export type DayUpdate = Tables['days']['Update'];
export type StopInsert = Tables['stops']['Insert'];
export type StopUpdate = Tables['stops']['Update'];
export type AttachmentInsert = Tables['attachments']['Insert'];
export type ChecklistItemInsert = Tables['checklist_items']['Insert'];
export type ChecklistItemUpdate = Tables['checklist_items']['Update'];

/** Giorno con le sue tappe ordinate. */
export type DayWithStops = Day & { stops: Stop[] };
/** Viaggio completo con giorni e tappe — forma usata dall'editor. */
export type TripWithDays = Trip & { days: DayWithStops[] };
