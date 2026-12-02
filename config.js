// ─────────────────────────────────────────────────────────────
//  Fill in the two Supabase values (see SETUP.md). Leave them empty to
//  preview the site with the starter content only (no editing, no orders saved).
//  The anon key is SAFE to publish: the database rules decide what it may do.
// ─────────────────────────────────────────────────────────────
window.SITE_CONFIG = {
  supabaseUrl: "https://lheplpdetvmlyhgcxkaq.supabase.co",      // e.g. "https://abcdxyz.supabase.co"
  supabaseAnonKey: "sb_publishable_W0h5piEhvbfbC8oOFbXbwQ_b13ALg00",  // Project Settings → API → "anon public" (or publishable) key
  bucket: "site"        // storage bucket created by supabase/setup.sql
};
