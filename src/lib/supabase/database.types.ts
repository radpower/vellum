export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = "admin" | "client";
export type ProjectStatus =
  | "planning"
  | "in_progress"
  | "review"
  | "completed"
  | "archived";
export type MilestoneStatus =
  | "planning"
  | "in_progress"
  | "review"
  | "completed";
export type VatRegime =
  | "normal_23"
  | "intermediate_13"
  | "reduced_6"
  | "exempt_art53";
export type QuoteStatus =
  | "draft"
  | "sent"
  | "approved"
  | "changes_requested"
  | "expired";
export type DeliverableStatus =
  | "pending_review"
  | "approved"
  | "changes_requested";
export type InvoiceStatus = "unpaid" | "paid" | "overdue";
export type AuditEntityType =
  | "quote"
  | "deliverable"
  | "invoice"
  | "project"
  | "profile"
  | "gdpr";

export interface QuoteLineItem {
  description: string;
  quantity: number;
  unit_price_cents: number;
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          role: UserRole;
          full_name: string;
          company_name: string | null;
          email: string;
          nif: string | null;
          postal_code: string | null;
          fiscal_address: string | null;
          city: string | null;
          phone: string | null;
          last_gdpr_export_at: string | null;
          deletion_requested_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          role?: UserRole;
          full_name?: string;
          company_name?: string | null;
          email: string;
          nif?: string | null;
          postal_code?: string | null;
          fiscal_address?: string | null;
          city?: string | null;
          phone?: string | null;
          last_gdpr_export_at?: string | null;
          deletion_requested_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          role?: UserRole;
          full_name?: string;
          company_name?: string | null;
          email?: string;
          nif?: string | null;
          postal_code?: string | null;
          fiscal_address?: string | null;
          city?: string | null;
          phone?: string | null;
          last_gdpr_export_at?: string | null;
          deletion_requested_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      projects: {
        Row: {
          id: string;
          client_id: string;
          name: string;
          description: string | null;
          status: ProjectStatus;
          progress_percent: number;
          start_date: string | null;
          target_end_date: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          client_id: string;
          name: string;
          description?: string | null;
          status?: ProjectStatus;
          progress_percent?: number;
          start_date?: string | null;
          target_end_date?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          client_id?: string;
          name?: string;
          description?: string | null;
          status?: ProjectStatus;
          progress_percent?: number;
          start_date?: string | null;
          target_end_date?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "projects_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "projects_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      milestones: {
        Row: {
          id: string;
          project_id: string;
          title: string;
          description: string | null;
          status: MilestoneStatus;
          sort_order: number;
          due_date: string | null;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          project_id: string;
          title: string;
          description?: string | null;
          status?: MilestoneStatus;
          sort_order?: number;
          due_date?: string | null;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          project_id?: string;
          title?: string;
          description?: string | null;
          status?: MilestoneStatus;
          sort_order?: number;
          due_date?: string | null;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "milestones_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      quotes: {
        Row: {
          id: string;
          project_id: string;
          quote_number: string;
          title: string;
          description: string | null;
          version: number;
          status: QuoteStatus;
          valid_until: string;
          line_items: Json;
          subtotal_cents: number;
          vat_regime: VatRegime;
          vat_cents: number;
          total_cents: number;
          currency: string;
          document_path: string | null;
          approved_at: string | null;
          approved_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          project_id: string;
          quote_number: string;
          title: string;
          description?: string | null;
          version?: number;
          status?: QuoteStatus;
          valid_until: string;
          line_items?: Json;
          subtotal_cents?: number;
          vat_regime?: VatRegime;
          vat_cents?: number;
          total_cents?: number;
          currency?: string;
          document_path?: string | null;
          approved_at?: string | null;
          approved_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          project_id?: string;
          quote_number?: string;
          title?: string;
          description?: string | null;
          version?: number;
          status?: QuoteStatus;
          valid_until?: string;
          line_items?: Json;
          subtotal_cents?: number;
          vat_regime?: VatRegime;
          vat_cents?: number;
          total_cents?: number;
          currency?: string;
          document_path?: string | null;
          approved_at?: string | null;
          approved_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "quotes_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "quotes_approved_by_fkey";
            columns: ["approved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      deliverables: {
        Row: {
          id: string;
          project_id: string;
          milestone_id: string | null;
          title: string;
          description: string | null;
          version: number;
          status: DeliverableStatus;
          file_path: string | null;
          file_name: string | null;
          file_mime_type: string | null;
          file_size_bytes: number | null;
          approved_at: string | null;
          approved_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          project_id: string;
          milestone_id?: string | null;
          title: string;
          description?: string | null;
          version?: number;
          status?: DeliverableStatus;
          file_path?: string | null;
          file_name?: string | null;
          file_mime_type?: string | null;
          file_size_bytes?: number | null;
          approved_at?: string | null;
          approved_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          project_id?: string;
          milestone_id?: string | null;
          title?: string;
          description?: string | null;
          version?: number;
          status?: DeliverableStatus;
          file_path?: string | null;
          file_name?: string | null;
          file_mime_type?: string | null;
          file_size_bytes?: number | null;
          approved_at?: string | null;
          approved_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "deliverables_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "deliverables_milestone_id_fkey";
            columns: ["milestone_id"];
            isOneToOne: false;
            referencedRelation: "milestones";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "deliverables_approved_by_fkey";
            columns: ["approved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      comments: {
        Row: {
          id: string;
          project_id: string;
          deliverable_id: string | null;
          quote_id: string | null;
          author_id: string;
          body: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          project_id: string;
          deliverable_id?: string | null;
          quote_id?: string | null;
          author_id: string;
          body: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          project_id?: string;
          deliverable_id?: string | null;
          quote_id?: string | null;
          author_id?: string;
          body?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "comments_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "comments_deliverable_id_fkey";
            columns: ["deliverable_id"];
            isOneToOne: false;
            referencedRelation: "deliverables";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "comments_quote_id_fkey";
            columns: ["quote_id"];
            isOneToOne: false;
            referencedRelation: "quotes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "comments_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      invoices: {
        Row: {
          id: string;
          project_id: string;
          invoice_number: string;
          description: string | null;
          issue_date: string;
          due_date: string;
          amount_cents: number;
          vat_regime: VatRegime;
          currency: string;
          status: InvoiceStatus;
          pdf_storage_path: string;
          pdf_file_name: string;
          payment_iban: string | null;
          payment_mbway: string | null;
          payment_entity: string | null;
          payment_reference: string | null;
          paid_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          project_id: string;
          invoice_number: string;
          description?: string | null;
          issue_date: string;
          due_date: string;
          amount_cents: number;
          vat_regime?: VatRegime;
          currency?: string;
          status?: InvoiceStatus;
          pdf_storage_path: string;
          pdf_file_name: string;
          payment_iban?: string | null;
          payment_mbway?: string | null;
          payment_entity?: string | null;
          payment_reference?: string | null;
          paid_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          project_id?: string;
          invoice_number?: string;
          description?: string | null;
          issue_date?: string;
          due_date?: string;
          amount_cents?: number;
          vat_regime?: VatRegime;
          currency?: string;
          status?: InvoiceStatus;
          pdf_storage_path?: string;
          pdf_file_name?: string;
          payment_iban?: string | null;
          payment_mbway?: string | null;
          payment_entity?: string | null;
          payment_reference?: string | null;
          paid_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "invoices_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      audit_logs: {
        Row: {
          id: string;
          project_id: string | null;
          actor_id: string | null;
          actor_email: string;
          actor_nif: string | null;
          entity_type: AuditEntityType;
          entity_id: string;
          entity_version: number | null;
          action: string;
          metadata: Json;
          ip_address: string | null;
          user_agent: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          project_id?: string | null;
          actor_id?: string | null;
          actor_email: string;
          actor_nif?: string | null;
          entity_type: AuditEntityType;
          entity_id: string;
          entity_version?: number | null;
          action: string;
          metadata?: Json;
          ip_address?: string | null;
          user_agent?: string | null;
          created_at?: string;
        };
        Update: never;
        Relationships: [
          {
            foreignKeyName: "audit_logs_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "audit_logs_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      is_admin_aal2: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      is_project_client: {
        Args: { p_project_id: string };
        Returns: boolean;
      };
      respond_to_quote: {
        Args: {
          p_quote_id: string;
          p_decision: "approved" | "changes_requested";
          p_comment?: string | null;
          p_ip_address?: string | null;
          p_user_agent?: string | null;
        };
        Returns: Database["public"]["Tables"]["quotes"]["Row"];
      };
      respond_to_deliverable: {
        Args: {
          p_deliverable_id: string;
          p_decision: "approved" | "changes_requested";
          p_comment?: string | null;
          p_ip_address?: string | null;
          p_user_agent?: string | null;
        };
        Returns: Database["public"]["Tables"]["deliverables"]["Row"];
      };
      request_gdpr_export: {
        Args: {
          p_ip_address?: string | null;
          p_user_agent?: string | null;
        };
        Returns: string;
      };
    };
    Enums: {
      user_role: UserRole;
      project_status: ProjectStatus;
      milestone_status: MilestoneStatus;
      vat_regime: VatRegime;
      quote_status: QuoteStatus;
      deliverable_status: DeliverableStatus;
      invoice_status: InvoiceStatus;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}
