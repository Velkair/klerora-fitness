// Connexion au serveur de synchronisation (Supabase, projet « klerora-projets »), partagé avec
// Klerora - Projets et Klerora - Repas. Ces deux valeurs sont PUBLIQUES par conception : elles
// identifient le serveur mais ne donnent accès à aucune donnée. Chaque ligne est protégée par
// les règles RLS : seuls les membres d'un espace peuvent lire ou écrire ses données.
export const SUPABASE_URL = 'https://nbunrerqizjcegkdixja.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_GeaapTkMLimvjQueV16ntg_oSYFFoTl';
export const APP_NAME = 'Klerora - Fitness';
export const APP_VERSION = '1.0.0';
