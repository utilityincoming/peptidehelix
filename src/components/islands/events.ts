/** Fixed event names only. Never forward query text, sequences or identifiers. */
type Action = 'illustration_change' | 'scale_change' | 'study_site_select' | 'home_residue_select' | 'sequence_copy' | 'wheel_select' | 'wheel_table_open' | 'pdb_load' | 'pdb_representation'
  | 'compare_add' | 'compare_remove' | 'compare_clear' | 'compare_selection'
  | 'bookmark_save' | 'bookmark_remove' | 'collection_save' | 'collection_open' | 'collection_delete'
  | 'workspace_share' | 'export_workspace' | 'timeline_share' | 'evidence_share'
  | 'export_svg' | 'export_png' | 'print_comparison'
  | 'paper_save' | 'paper_remove' | 'doi_click' | 'export_bibtex' | 'export_ris' | 'export_csv';

export function track(name: Action) {
  const client = window as Window & { va?: (event: 'event', payload: { name: Action }) => void };
  try {
    client.va?.('event', { name });
  } catch {
    // Analytics must never interrupt copying, navigation or a download.
  }
}
