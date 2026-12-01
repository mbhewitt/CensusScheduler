-- #940 R3 (Mew 2026-11-30, "just do it, this is the off season"): everyone
-- holding the old Admin role (2) loses it; SuperAdmin (1) is renamed Admin and
-- is the only admin role in code. Role 2 is kept, retired and hidden, so
-- history still names it. Shift rights now come from grants (#943).
UPDATE op_volunteer_roles SET remove_role = true, add_role = false, changed_by = -9
WHERE role_id = 2 AND NOT remove_role;
UPDATE op_roles SET role = 'RetiredAdmin', display = 0, delete_role = 1, changed_by = -9
WHERE role_id = 2;
UPDATE op_roles SET role = 'Admin', changed_by = -9 WHERE role_id = 1;
DELETE FROM op_permission_grant WHERE grantee_type = 'role' AND grantee_id = 2;
