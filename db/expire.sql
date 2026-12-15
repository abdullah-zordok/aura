delete from labs_aura.workspaces where expires_at<=now();
delete from labs_aura.rate_limits where created_at < now()-interval '1 hour';
