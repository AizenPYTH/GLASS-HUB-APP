
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "account_deletion_requests": {
                  Row: {
                    "auth_deleted_at": string | null,"auth_deleted_by": string | null,"email": string | null,"id": string,"note": string | null,"processed_at": string | null,"processed_by": string | null,"reason": string | null,"requested_at": string,"status": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "auth_deleted_at"?: string | null,"auth_deleted_by"?: string | null,"email"?: string | null,"id"?: string,"note"?: string | null,"processed_at"?: string | null,"processed_by"?: string | null,"reason"?: string | null,"requested_at"?: string,"status"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "auth_deleted_at"?: string | null,"auth_deleted_by"?: string | null,"email"?: string | null,"id"?: string,"note"?: string | null,"processed_at"?: string | null,"processed_by"?: string | null,"reason"?: string | null,"requested_at"?: string,"status"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"account_logins": {
                  Row: {
                    "created_at": string,"created_by": string | null,"login_id": string,"must_change_password": boolean,"temp_expires_at": string | null,"temp_password_hash": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"login_id": string,"must_change_password"?: boolean,"temp_expires_at"?: string | null,"temp_password_hash"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"login_id"?: string,"must_change_password"?: boolean,"temp_expires_at"?: string | null,"temp_password_hash"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"details": NonNullable<Json>,"entity_id": string | null,"entity_type": string | null,"id": number,"shop_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"entity_id"?: string | null,"entity_type"?: string | null,"id"?: never,"shop_id"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"entity_id"?: string | null,"entity_type"?: string | null,"id"?: never,"shop_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_log_shop_id_fkey"
      columns: ["shop_id"]
isOneToOne: false
      referencedRelation: "shops"
      referencedColumns: ["id"]
    }
                  ]
                },"brand_aliases": {
                  Row: {
                    "brand_id": string | null,"needs_review": boolean,"note": string | null,"supplier_label": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brand_id"?: string | null,"needs_review"?: boolean,"note"?: string | null,"supplier_label": string
                  }
                  Update: {
                    "brand_id"?: string | null,"needs_review"?: boolean,"note"?: string | null,"supplier_label"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "brand_aliases_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["id"]
    }
                  ]
                },"brands": {
                  Row: {
                    "created_at": string,"id": string,"is_active": boolean,"name": string,"slug": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"name": string,"slug": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"slug"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"catalog_import_rows": {
                  Row: {
                    "brand": string | null,"cell_brand": string | null,"cell_main_model": string | null,"cell_model": string | null,"cell_ref": string | null,"import_id": string,"main_model": string | null,"model": string | null,"ref": string | null,"row_number": number,"styles": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "brand"?: string | null,"cell_brand"?: string | null,"cell_main_model"?: string | null,"cell_model"?: string | null,"cell_ref"?: string | null,"import_id": string,"main_model"?: string | null,"model"?: string | null,"ref"?: string | null,"row_number": number,"styles"?: NonNullable<Json>
                  }
                  Update: {
                    "brand"?: string | null,"cell_brand"?: string | null,"cell_main_model"?: string | null,"cell_model"?: string | null,"cell_ref"?: string | null,"import_id"?: string,"main_model"?: string | null,"model"?: string | null,"ref"?: string | null,"row_number"?: number,"styles"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "catalog_import_rows_import_id_fkey"
      columns: ["import_id"]
isOneToOne: false
      referencedRelation: "catalog_imports"
      referencedColumns: ["id"]
    }
                  ]
                },"catalog_imports": {
                  Row: {
                    "file_name": string,"file_sha256": string,"id": string,"imported_at": string,"imported_by": string | null,"row_count": number,"sheet_name": string,"sheet_title": string | null,"status": string,"summary": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "file_name": string,"file_sha256": string,"id"?: string,"imported_at"?: string,"imported_by"?: string | null,"row_count": number,"sheet_name": string,"sheet_title"?: string | null,"status"?: string,"summary"?: NonNullable<Json>
                  }
                  Update: {
                    "file_name"?: string,"file_sha256"?: string,"id"?: string,"imported_at"?: string,"imported_by"?: string | null,"row_count"?: number,"sheet_name"?: string,"sheet_title"?: string | null,"status"?: string,"summary"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"catalog_issues": {
                  Row: {
                    "created_at": string,"details": string | null,"id": string,"import_id": string,"issue_type": string,"product_codes": (string)[],"resolution_note": string | null,"resolved_at": string | null,"resolved_by": string | null,"severity": string,"source_rows": (number)[],"status": string,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"details"?: string | null,"id"?: string,"import_id": string,"issue_type": string,"product_codes"?: (string)[],"resolution_note"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"severity": string,"source_rows"?: (number)[],"status"?: string,"title": string
                  }
                  Update: {
                    "created_at"?: string,"details"?: string | null,"id"?: string,"import_id"?: string,"issue_type"?: string,"product_codes"?: (string)[],"resolution_note"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"severity"?: string,"source_rows"?: (number)[],"status"?: string,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "catalog_issues_import_id_fkey"
      columns: ["import_id"]
isOneToOne: false
      referencedRelation: "catalog_imports"
      referencedColumns: ["id"]
    }
                  ]
                },"compatibilities": {
                  Row: {
                    "created_at": string,"device_model_id": string,"flag_reasons": (string)[],"id": string,"product_id": string,"review_note": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"source_import_id": string | null,"source_rows": (number)[],"status": Database["public"]['Enums']["compatibility_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"device_model_id": string,"flag_reasons"?: (string)[],"id"?: string,"product_id": string,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"source_import_id"?: string | null,"source_rows"?: (number)[],"status"?: Database["public"]['Enums']["compatibility_status"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"device_model_id"?: string,"flag_reasons"?: (string)[],"id"?: string,"product_id"?: string,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"source_import_id"?: string | null,"source_rows"?: (number)[],"status"?: Database["public"]['Enums']["compatibility_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "compatibilities_device_model_id_fkey"
      columns: ["device_model_id"]
isOneToOne: false
      referencedRelation: "device_models"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "compatibilities_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "compatibilities_source_import_id_fkey"
      columns: ["source_import_id"]
isOneToOne: false
      referencedRelation: "catalog_imports"
      referencedColumns: ["id"]
    }
                  ]
                },"device_models": {
                  Row: {
                    "brand_id": string | null,"created_at": string,"display_name": string,"id": string,"model_key": string,"needs_review": boolean,"region_variant": string | null,"review_note": string | null,"search_text": string,"supplier_name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brand_id"?: string | null,"created_at"?: string,"display_name": string,"id"?: string,"model_key": string,"needs_review"?: boolean,"region_variant"?: string | null,"review_note"?: string | null,"search_text": string,"supplier_name": string,"updated_at"?: string
                  }
                  Update: {
                    "brand_id"?: string | null,"created_at"?: string,"display_name"?: string,"id"?: string,"model_key"?: string,"needs_review"?: boolean,"region_variant"?: string | null,"review_note"?: string | null,"search_text"?: string,"supplier_name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "device_models_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["id"]
    }
                  ]
                },"display_layout_slots": {
                  Row: {
                    "label": string,"layout_id": string,"needs_review": boolean,"note": string | null,"product_id": string | null,"slot_number": number
                  }
                  ComputedFields: never
                  Insert: {
                    "label": string,"layout_id": string,"needs_review"?: boolean,"note"?: string | null,"product_id"?: string | null,"slot_number": number
                  }
                  Update: {
                    "label"?: string,"layout_id"?: string,"needs_review"?: boolean,"note"?: string | null,"product_id"?: string | null,"slot_number"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "display_layout_slots_layout_id_fkey"
      columns: ["layout_id"]
isOneToOne: false
      referencedRelation: "display_layouts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "display_layout_slots_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"display_layouts": {
                  Row: {
                    "code": string,"created_at": string,"grid_columns": number,"id": string,"is_active": boolean,"name": string,"notes": string | null,"slot_count": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"grid_columns"?: number,"id"?: string,"is_active"?: boolean,"name": string,"notes"?: string | null,"slot_count": number,"updated_at"?: string
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"grid_columns"?: number,"id"?: string,"is_active"?: boolean,"name"?: string,"notes"?: string | null,"slot_count"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"displays": {
                  Row: {
                    "assigned_at": string | null,"code": string,"created_at": string,"id": string,"layout_id": string,"name": string | null,"qr_token": string,"retired_at": string | null,"shop_id": string | null,"status": Database["public"]['Enums']["display_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_at"?: string | null,"code": string,"created_at"?: string,"id"?: string,"layout_id": string,"name"?: string | null,"qr_token"?: string,"retired_at"?: string | null,"shop_id"?: string | null,"status"?: Database["public"]['Enums']["display_status"],"updated_at"?: string
                  }
                  Update: {
                    "assigned_at"?: string | null,"code"?: string,"created_at"?: string,"id"?: string,"layout_id"?: string,"name"?: string | null,"qr_token"?: string,"retired_at"?: string | null,"shop_id"?: string | null,"status"?: Database["public"]['Enums']["display_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "displays_layout_id_fkey"
      columns: ["layout_id"]
isOneToOne: false
      referencedRelation: "display_layouts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "displays_shop_id_fkey"
      columns: ["shop_id"]
isOneToOne: false
      referencedRelation: "shops"
      referencedColumns: ["id"]
    }
                  ]
                },"model_lookups": {
                  Row: {
                    "brand": string | null,"candidates": (string)[] | null,"confirmed_at": string | null,"created_at": string,"created_by": string | null,"detected_at": string | null,"expires_at": string,"id": string,"model_code": string | null,"model_name": string | null,"platform": string | null,"search_query": string | null,"shop_id": string,"submit_count": number,"token": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brand"?: string | null,"candidates"?: (string)[] | null,"confirmed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"detected_at"?: string | null,"expires_at"?: string,"id"?: string,"model_code"?: string | null,"model_name"?: string | null,"platform"?: string | null,"search_query"?: string | null,"shop_id": string,"submit_count"?: number,"token"?: string
                  }
                  Update: {
                    "brand"?: string | null,"candidates"?: (string)[] | null,"confirmed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"detected_at"?: string | null,"expires_at"?: string,"id"?: string,"model_code"?: string | null,"model_name"?: string | null,"platform"?: string | null,"search_query"?: string | null,"shop_id"?: string,"submit_count"?: number,"token"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "model_lookups_shop_id_fkey"
      columns: ["shop_id"]
isOneToOne: false
      referencedRelation: "shops"
      referencedColumns: ["id"]
    }
                  ]
                },"order_events": {
                  Row: {
                    "actor_id": string | null,"created_at": string,"from_status": Database["public"]['Enums']["order_status"] | null,"id": number,"note": string | null,"order_id": string,"to_status": Database["public"]['Enums']["order_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"created_at"?: string,"from_status"?: Database["public"]['Enums']["order_status"] | null,"id"?: never,"note"?: string | null,"order_id": string,"to_status": Database["public"]['Enums']["order_status"]
                  }
                  Update: {
                    "actor_id"?: string | null,"created_at"?: string,"from_status"?: Database["public"]['Enums']["order_status"] | null,"id"?: never,"note"?: string | null,"order_id"?: string,"to_status"?: Database["public"]['Enums']["order_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_events_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"order_items": {
                  Row: {
                    "id": string,"order_id": string,"product_id": string,"quantity": number,"quantity_received": number | null,"unit_price_cents": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"order_id": string,"product_id": string,"quantity": number,"quantity_received"?: number | null,"unit_price_cents"?: number | null
                  }
                  Update: {
                    "id"?: string,"order_id"?: string,"product_id"?: string,"quantity"?: number,"quantity_received"?: number | null,"unit_price_cents"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_items_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"orders": {
                  Row: {
                    "cancelled_at": string | null,"confirmed_at": string | null,"created_at": string,"created_by": string | null,"currency": string,"display_id": string,"has_shortage": boolean,"has_unpriced_items": boolean,"id": string,"notes": string | null,"received_at": string | null,"received_by": string | null,"reference": string | null,"shipped_at": string | null,"shop_id": string,"status": Database["public"]['Enums']["order_status"],"submitted_at": string | null,"submitted_by": string | null,"total_cents": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancelled_at"?: string | null,"confirmed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"currency"?: string,"display_id": string,"has_shortage"?: boolean,"has_unpriced_items"?: boolean,"id"?: string,"notes"?: string | null,"received_at"?: string | null,"received_by"?: string | null,"reference"?: string | null,"shipped_at"?: string | null,"shop_id": string,"status"?: Database["public"]['Enums']["order_status"],"submitted_at"?: string | null,"submitted_by"?: string | null,"total_cents"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "cancelled_at"?: string | null,"confirmed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"currency"?: string,"display_id"?: string,"has_shortage"?: boolean,"has_unpriced_items"?: boolean,"id"?: string,"notes"?: string | null,"received_at"?: string | null,"received_by"?: string | null,"reference"?: string | null,"shipped_at"?: string | null,"shop_id"?: string,"status"?: Database["public"]['Enums']["order_status"],"submitted_at"?: string | null,"submitted_by"?: string | null,"total_cents"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_display_id_fkey"
      columns: ["display_id"]
isOneToOne: false
      referencedRelation: "displays"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_shop_id_fkey"
      columns: ["shop_id"]
isOneToOne: false
      referencedRelation: "shops"
      referencedColumns: ["id"]
    }
                  ]
                },"platform_admins": {
                  Row: {
                    "created_at": string,"is_active": boolean,"note": string | null,"role": Database["public"]['Enums']["platform_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"is_active"?: boolean,"note"?: string | null,"role"?: Database["public"]['Enums']["platform_role"],"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"is_active"?: boolean,"note"?: string | null,"role"?: Database["public"]['Enums']["platform_role"],"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"product_lines": {
                  Row: {
                    "code": string,"created_at": string,"id": string,"name": string,"supplier_name": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"id"?: string,"name": string,"supplier_name"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"id"?: string,"name"?: string,"supplier_name"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"products": {
                  Row: {
                    "code": string | null,"created_at": string,"currency": string,"id": string,"import_key": string,"notes": string | null,"position": number,"prices_updated_at": string | null,"prices_updated_by": string | null,"product_line_id": string,"recommended_retail_price_cents": number | null,"source_import_id": string | null,"status": Database["public"]['Enums']["product_status"],"supplier_main_model": string | null,"supplier_ref_label": string,"unit_price_cents": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code"?: string | null,"created_at"?: string,"currency"?: string,"id"?: string,"import_key": string,"notes"?: string | null,"position": number,"prices_updated_at"?: string | null,"prices_updated_by"?: string | null,"product_line_id": string,"recommended_retail_price_cents"?: number | null,"source_import_id"?: string | null,"status"?: Database["public"]['Enums']["product_status"],"supplier_main_model"?: string | null,"supplier_ref_label": string,"unit_price_cents"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "code"?: string | null,"created_at"?: string,"currency"?: string,"id"?: string,"import_key"?: string,"notes"?: string | null,"position"?: number,"prices_updated_at"?: string | null,"prices_updated_by"?: string | null,"product_line_id"?: string,"recommended_retail_price_cents"?: number | null,"source_import_id"?: string | null,"status"?: Database["public"]['Enums']["product_status"],"supplier_main_model"?: string | null,"supplier_ref_label"?: string,"unit_price_cents"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "products_product_line_id_fkey"
      columns: ["product_line_id"]
isOneToOne: false
      referencedRelation: "product_lines"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "products_source_import_id_fkey"
      columns: ["source_import_id"]
isOneToOne: false
      referencedRelation: "catalog_imports"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"email": string | null,"full_name": string | null,"id": string,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email"?: string | null,"full_name"?: string | null,"id": string,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string | null,"full_name"?: string | null,"id"?: string,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"sale_models": {
                  Row: {
                    "device_model_id": string,"movement_id": number,"shop_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "device_model_id": string,"movement_id": number,"shop_id": string
                  }
                  Update: {
                    "device_model_id"?: string,"movement_id"?: number,"shop_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sale_models_device_model_id_fkey"
      columns: ["device_model_id"]
isOneToOne: false
      referencedRelation: "device_models"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sale_models_movement_id_fkey"
      columns: ["movement_id"]
isOneToOne: true
      referencedRelation: "stock_movements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sale_models_shop_id_fkey"
      columns: ["shop_id"]
isOneToOne: false
      referencedRelation: "shops"
      referencedColumns: ["id"]
    }
                  ]
                },"shop_invitations": {
                  Row: {
                    "accepted_at": string | null,"accepted_by": string | null,"created_at": string,"declined_at": string | null,"email": string,"expires_at": string,"id": string,"invited_by": string | null,"is_owner": boolean,"revoked_at": string | null,"role": Database["public"]['Enums']["shop_role"],"shop_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"created_at"?: string,"declined_at"?: string | null,"email": string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"is_owner"?: boolean,"revoked_at"?: string | null,"role": Database["public"]['Enums']["shop_role"],"shop_id": string
                  }
                  Update: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"created_at"?: string,"declined_at"?: string | null,"email"?: string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"is_owner"?: boolean,"revoked_at"?: string | null,"role"?: Database["public"]['Enums']["shop_role"],"shop_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shop_invitations_shop_id_fkey"
      columns: ["shop_id"]
isOneToOne: false
      referencedRelation: "shops"
      referencedColumns: ["id"]
    }
                  ]
                },"shop_members": {
                  Row: {
                    "created_at": string,"disabled_at": string | null,"disabled_by": string | null,"id": string,"invited_by": string | null,"is_owner": boolean,"joined_at": string,"role": Database["public"]['Enums']["shop_role"],"shop_id": string,"status": Database["public"]['Enums']["member_status"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"disabled_at"?: string | null,"disabled_by"?: string | null,"id"?: string,"invited_by"?: string | null,"is_owner"?: boolean,"joined_at"?: string,"role": Database["public"]['Enums']["shop_role"],"shop_id": string,"status"?: Database["public"]['Enums']["member_status"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"disabled_at"?: string | null,"disabled_by"?: string | null,"id"?: string,"invited_by"?: string | null,"is_owner"?: boolean,"joined_at"?: string,"role"?: Database["public"]['Enums']["shop_role"],"shop_id"?: string,"status"?: Database["public"]['Enums']["member_status"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shop_members_shop_id_fkey"
      columns: ["shop_id"]
isOneToOne: false
      referencedRelation: "shops"
      referencedColumns: ["id"]
    }
                  ]
                },"shop_prices": {
                  Row: {
                    "price_cents": number,"product_id": string,"shop_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "price_cents": number,"product_id": string,"shop_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "price_cents"?: number,"product_id"?: string,"shop_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "shop_prices_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shop_prices_shop_id_fkey"
      columns: ["shop_id"]
isOneToOne: false
      referencedRelation: "shops"
      referencedColumns: ["id"]
    }
                  ]
                },"shops": {
                  Row: {
                    "activated_at": string | null,"address_line1": string | null,"address_line2": string | null,"city": string | null,"country_code": string,"created_at": string,"created_by": string | null,"email": string | null,"id": string,"is_demo": boolean,"legal_name": string | null,"name": string,"phone": string | null,"postal_code": string | null,"shop_code": string,"siret": string | null,"status": Database["public"]['Enums']["shop_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activated_at"?: string | null,"address_line1"?: string | null,"address_line2"?: string | null,"city"?: string | null,"country_code"?: string,"created_at"?: string,"created_by"?: string | null,"email"?: string | null,"id"?: string,"is_demo"?: boolean,"legal_name"?: string | null,"name": string,"phone"?: string | null,"postal_code"?: string | null,"shop_code"?: string,"siret"?: string | null,"status"?: Database["public"]['Enums']["shop_status"],"updated_at"?: string
                  }
                  Update: {
                    "activated_at"?: string | null,"address_line1"?: string | null,"address_line2"?: string | null,"city"?: string | null,"country_code"?: string,"created_at"?: string,"created_by"?: string | null,"email"?: string | null,"id"?: string,"is_demo"?: boolean,"legal_name"?: string | null,"name"?: string,"phone"?: string | null,"postal_code"?: string | null,"shop_code"?: string,"siret"?: string | null,"status"?: Database["public"]['Enums']["shop_status"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"stock_levels": {
                  Row: {
                    "alert_threshold": number,"display_id": string,"product_id": string,"quantity": number,"shop_id": string,"target_quantity": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alert_threshold"?: number,"display_id": string,"product_id": string,"quantity"?: number,"shop_id": string,"target_quantity"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "alert_threshold"?: number,"display_id"?: string,"product_id"?: string,"quantity"?: number,"shop_id"?: string,"target_quantity"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_levels_display_id_fkey"
      columns: ["display_id"]
isOneToOne: false
      referencedRelation: "displays"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_levels_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_levels_shop_id_fkey"
      columns: ["shop_id"]
isOneToOne: false
      referencedRelation: "shops"
      referencedColumns: ["id"]
    }
                  ]
                },"stock_movements": {
                  Row: {
                    "client_request_id": string | null,"display_id": string,"id": number,"movement_type": Database["public"]['Enums']["stock_movement_type"],"order_id": string | null,"performed_at": string,"performed_by": string | null,"product_id": string,"quantity_after": number,"quantity_delta": number,"reason": string | null,"shop_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client_request_id"?: string | null,"display_id": string,"id"?: never,"movement_type": Database["public"]['Enums']["stock_movement_type"],"order_id"?: string | null,"performed_at"?: string,"performed_by"?: string | null,"product_id": string,"quantity_after": number,"quantity_delta": number,"reason"?: string | null,"shop_id": string
                  }
                  Update: {
                    "client_request_id"?: string | null,"display_id"?: string,"id"?: never,"movement_type"?: Database["public"]['Enums']["stock_movement_type"],"order_id"?: string | null,"performed_at"?: string,"performed_by"?: string | null,"product_id"?: string,"quantity_after"?: number,"quantity_delta"?: number,"reason"?: string | null,"shop_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_movements_display_id_fkey"
      columns: ["display_id"]
isOneToOne: false
      referencedRelation: "displays"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_movements_order_fk"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_movements_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_movements_shop_id_fkey"
      columns: ["shop_id"]
isOneToOne: false
      referencedRelation: "shops"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_invitation":
{ Args: { "p_invitation_id": string }; Returns: string
                           },
"admin_assign_display":
{ Args: { "p_display_id": string,"p_name"?: string,"p_shop_id": string }; Returns: undefined
                           },
"admin_catalog_products":
{ Args: Record<PropertyKey, never>; Returns: {
              "code": string,"id": string,"position": number,"prices_updated_at": string,"recommended_retail_price_cents": number,"status": Database["public"]['Enums']["product_status"],"supplier_ref_label": string,"unit_price_cents": number
            }[]
                           },
"admin_catalog_protection":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_clients_activity":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_complete_account_deletion":
{ Args: { "p_note"?: string,"p_request_id": string }; Returns: undefined
                           },
"admin_create_display":
{ Args: { "p_code"?: string,"p_layout_code"?: string }; Returns: Json
                           },
"admin_create_shop":
{ Args: { "p_city"?: string,"p_name": string,"p_owner_email": string,"p_phone"?: string,"p_postal_code"?: string }; Returns: string
                           },
"admin_create_shop_account":
{ Args: { "p_address"?: string,"p_city"?: string,"p_owner_name": string,"p_postal_code"?: string,"p_shop_name": string }; Returns: Json
                           },
"admin_delete_auth_account":
{ Args: { "p_confirmation": string,"p_request_id": string }; Returns: undefined
                           },
"admin_flagged_compatibilities":
{ Args: { "p_limit"?: number }; Returns: Json
                           },
"admin_get_overview":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_identify_trace":
{ Args: { "p_trace": string }; Returns: Json
                           },
"admin_picking_list":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_record_initial_stock":
{ Args: { "p_display_id": string,"p_items": Json }; Returns: number
                           },
"admin_release_display":
{ Args: { "p_display_id": string }; Returns: undefined
                           },
"admin_resolve_catalog_alert":
{ Args: { "p_alert_id": string,"p_note"?: string }; Returns: undefined
                           },
"admin_resolve_catalog_issue":
{ Args: { "p_issue_id": string,"p_note": string,"p_status": string }; Returns: undefined
                           },
"admin_restock_priorities":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_review_compatibility":
{ Args: { "p_compatibility_id": string,"p_decision": Database["public"]['Enums']["compatibility_status"],"p_note": string }; Returns: undefined
                           },
"admin_set_catalog_access":
{ Args: { "p_exempt_hours"?: number,"p_full_compatibility_list": boolean,"p_limit_factor"?: number,"p_note"?: string,"p_search_enabled": boolean,"p_shop_id": string }; Returns: undefined
                           },
"admin_set_product_prices":
{ Args: { "p_product_id": string,"p_recommended_retail_price_cents": number,"p_unit_price_cents": number }; Returns: undefined
                           },
"admin_update_order_status":
{ Args: { "p_note"?: string,"p_order_id": string,"p_status": Database["public"]['Enums']["order_status"] }; Returns: undefined
                           },
"cancel_order":
{ Args: { "p_note"?: string,"p_order_id": string }; Returns: undefined
                           },
"catalog_product":
{ Args: { "p_device_model_id"?: string,"p_display_id"?: string,"p_product_id": string,"p_shop_id"?: string }; Returns: Json
                           },
"catalog_search":
{ Args: { "p_brand_id"?: string,"p_display_id"?: string,"p_query": string,"p_shop_id"?: string }; Returns: Json
                           },
"complete_first_login":
{ Args: { "p_email": string }; Returns: undefined
                           },
"create_export_ticket":
{ Args: { "p_kind": string,"p_month": string,"p_shop_id": string }; Returns: Json
                           },
"create_model_lookup":
{ Args: { "p_shop_id": string }; Returns: {
              "expires_at": string,"id": string,"token": string
            }[]
                           },
"decline_invitation":
{ Args: { "p_invitation_id": string }; Returns: undefined
                           },
"fill_restock_cart":
{ Args: { "p_display_id": string }; Returns: Json
                           },
"find_shop":
{ Args: { "p_code": string }; Returns: Json
                           },
"get_display_overview":
{ Args: { "p_display_id": string }; Returns: Json
                           },
"get_my_context":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_my_invitations":
{ Args: Record<PropertyKey, never>; Returns: {
              "created_at": string,"expires_at": string,"id": string,"invited_by_name": string,"is_owner": boolean,"role": Database["public"]['Enums']["shop_role"],"shop_city": string,"shop_id": string,"shop_name": string
            }[]
                           },
"invite_colleague":
{ Args: { "p_full_name": string,"p_shop_id": string }; Returns: Json
                           },
"invite_shop_member":
{ Args: { "p_email": string,"p_role": Database["public"]['Enums']["shop_role"],"p_shop_id": string }; Returns: string
                           },
"receive_order":
{ Args: { "p_order_id": string,"p_received"?: Json }; Returns: undefined
                           },
"record_sale":
{ Args: { "p_client_request_id"?: string,"p_device_model_id"?: string,"p_display_id": string,"p_product_id": string,"p_quantity"?: number }; Returns: Json
                           },
"record_stock_movement":
{ Args: { "p_client_request_id"?: string,"p_display_id": string,"p_movement_type": Database["public"]['Enums']["stock_movement_type"],"p_product_id": string,"p_quantity": number,"p_reason"?: string }; Returns: Json
                           },
"redeem_export_ticket":
{ Args: { "p_token": string }; Returns: Json
                           },
"renew_member_code":
{ Args: { "p_member_id": string }; Returns: Json
                           },
"request_account_deletion":
{ Args: { "p_reason"?: string }; Returns: string
                           },
"resolve_activation":
{ Args: { "p_code": string,"p_shop_code": string }; Returns: string
                           },
"resolve_display_token":
{ Args: { "p_token": string }; Returns: Json
                           },
"restock_suggestions":
{ Args: { "p_display_id": string }; Returns: Json
                           },
"revoke_invitation":
{ Args: { "p_invitation_id": string }; Returns: undefined
                           },
"search_catalog":
{ Args: { "p_brand_id"?: string,"p_display_id"?: string,"p_limit"?: number,"p_query"?: string }; Returns: {
              "alert_threshold": number,"brand_id": string,"brand_name": string,"compatibility_status": Database["public"]['Enums']["compatibility_status"],"device_model_id": string,"flag_reasons": (string)[],"model_name": string,"product_code": string,"product_id": string,"product_status": Database["public"]['Enums']["product_status"],"rank": number,"region_variant": string,"slot_number": number,"stock_quantity": number,"supplier_name": string
            }[]
                           },
"set_cart_item":
{ Args: { "p_display_id": string,"p_product_id": string,"p_quantity": number }; Returns: string
                           },
"set_member_role":
{ Args: { "p_member_id": string,"p_role": Database["public"]['Enums']["shop_role"] }; Returns: undefined
                           },
"set_member_status":
{ Args: { "p_member_id": string,"p_status": Database["public"]['Enums']["member_status"] }; Returns: undefined
                           },
"set_shop_price":
{ Args: { "p_price_cents": number,"p_product_id": string,"p_shop_id": string }; Returns: undefined
                           },
"set_shop_prices_bulk":
{ Args: { "p_cents": number,"p_mode": string,"p_shop_id": string }; Returns: number
                           },
"set_stock_settings":
{ Args: { "p_alert_threshold": number,"p_display_id": string,"p_product_id": string,"p_target_quantity"?: number }; Returns: undefined
                           },
"shop_sales_stats":
{ Args: { "p_shop_id": string }; Returns: Json
                           },
"submit_model_lookup":
{ Args: { "p_brand"?: string,"p_candidates"?: (string)[],"p_confirmed"?: boolean,"p_model_code"?: string,"p_model_name"?: string,"p_platform": string,"p_search_query"?: string,"p_token": string }; Returns: Json
                           },
"submit_order":
{ Args: { "p_notes"?: string,"p_order_id": string }; Returns: string
                           }
          }
          Enums: {
            "compatibility_status": "supplier"|"flagged"|"validated"|"rejected","display_status": "in_stock"|"assigned"|"active"|"retired","member_status": "active"|"disabled","order_status": "draft"|"submitted"|"confirmed"|"shipped"|"received"|"cancelled","platform_role": "admin"|"support","product_status": "active"|"cancelled"|"unnumbered","shop_role": "admin"|"manager"|"employee","shop_status": "provisioned"|"active"|"suspended","stock_movement_type": "initial"|"sale"|"manual_in"|"manual_out"|"adjustment"|"order_receipt"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "compatibility_status": ["supplier", "flagged", "validated", "rejected"],"display_status": ["in_stock", "assigned", "active", "retired"],"member_status": ["active", "disabled"],"order_status": ["draft", "submitted", "confirmed", "shipped", "received", "cancelled"],"platform_role": ["admin", "support"],"product_status": ["active", "cancelled", "unnumbered"],"shop_role": ["admin", "manager", "employee"],"shop_status": ["provisioned", "active", "suspended"],"stock_movement_type": ["initial", "sale", "manual_in", "manual_out", "adjustment", "order_receipt"]
          }
        }
} as const
