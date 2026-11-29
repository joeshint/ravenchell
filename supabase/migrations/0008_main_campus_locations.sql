-- =============================================================================
-- 0008_main_campus_locations.sql
-- CvSU Lost and Found System — scope the system to CvSU Main Campus (Indang)
-- (safe to re-run)
--
-- * Only the Main Campus stays active. Other campuses are deactivated, not
--   deleted, so any existing reports that reference them stay intact.
-- * The generic locations from 0007 are replaced by the actual Main Campus
--   landmarks. Old rows are deactivated (hidden from forms and filters) but
--   kept so historical reports still show where they were.
-- * Found items are kept by the University Civil Security Services (UCSS)
--   Office, which becomes the only custody point and the claim office.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Campuses: Main Campus only
-- -----------------------------------------------------------------------------
insert into public.campuses (name, code, address, sort_order) values
  ('Main Campus (Indang)', 'MAIN', 'Indang, Cavite', 1)
on conflict do nothing;

update public.campuses set is_active = (code = 'MAIN')
 where is_active is distinct from (code = 'MAIN');

update public.campus_locations cl
   set is_active = false
  from public.campuses c
 where c.id = cl.campus_id and c.code <> 'MAIN' and cl.is_active;

-- -----------------------------------------------------------------------------
-- Main Campus locations (where an item was lost / found)
-- -----------------------------------------------------------------------------
with main as (select id from public.campuses where code = 'MAIN'),
wanted (name, is_custody_point, description) as (values
  ('University Plaza (Laya''t Diwa)',                                                false, null),
  ('Gate 1 (Main Gate)',                                                              false, null),
  ('Softball Field',                                                                  false, null),
  ('International House - Marketing',                                                 false, null),
  ('Bleachers',                                                                       false, null),
  ('Open Court',                                                                      false, null),
  ('University Oval - Grandstand',                                                    false, null),
  ('University Mall',                                                                 false, null),
  ('Office of Student Affairs and Services (OSAS) - University Registrar',            false, null),
  ('College of Sports and Physical Education and Recreation - University Gymnasium',  false, null),
  ('Boy''s Dormitory',                                                                false, null),
  ('Bahay Alumni',                                                                    false, null),
  ('Girl''s Dormitory',                                                               false, null),
  ('National Coffee Research, Development, and Extension Center (NCRDEC)',            false, null),
  ('Technology Demonstration Farm',                                                   false, null),
  ('Fruits and Vegetable Processing Center',                                          false, null),
  ('College of Agriculture, Food, Environment, and Natural Resources (CAFENR)',       false, null),
  ('Department of Crop Science (DCS)',                                                false, null),
  ('College of Economics, Management, and Development Studies (CEMDS)',               false, null),
  ('Research Center',                                                                 false, null),
  ('College of Tourism and Hospitality Management (CTHM)',                            false, null),
  ('College of Arts and Sciences (CAS)',                                              false, null),
  ('Old CEMDS Building',                                                              false, null),
  ('Administration Building - University Cashier',                                    false, null),
  ('College of Engineering and Information Technology (CEIT)',                        false, null),
  ('Child Development Center',                                                        false, null),
  ('Gate 2',                                                                          false, null),
  ('University Chapel',                                                               false, null),
  ('College of Criminal Justice (CCJ)',                                               false, null),
  ('University Clinic (Infirmary)',                                                   false, null),
  ('Science Highschool',                                                              false, null),
  ('Quadrangle',                                                                      false, null),
  ('College of Education (CED)',                                                      false, null),
  ('Hostel Tropicana',                                                                false, null),
  ('CvSU Agri-Eco Park',                                                              false, null),
  ('Saluysoy',                                                                        false, null),
  ('Baño De Señora Resort',                                                           false, null),
  ('International Convention Center (ICON)',                                          false, null),
  ('College of Nursing (CON)',                                                        false, null),
  ('College of Veterinary Medicine and Biological Sciences (CVMBS)',                  false, null),
  ('CvSU Star Farm',                                                                  false, null),
  ('Department of Animal Science (DAS)',                                              false, null),
  ('Gate 3',                                                                          false, null),
  ('Lagoon',                                                                          false, null),
  ('Ladislao N. Diwa Memorial Library',                                               false, null),
  ('Gender and Development Research Center',                                          false, null),
  ('Graduate School',                                                                 false, null),
  ('S.M Rolle Hall',                                                                  false, null),
  -- Custody point: where found items are turned in and claimed.
  ('University Civil Security Services (UCSS) Office',                                true,
   'Found items are kept here until they are released to their owners.')
),
upserted as (
  insert into public.campus_locations (campus_id, name, is_custody_point, description, is_active)
  select main.id, w.name, w.is_custody_point, w.description, true
    from main cross join wanted w
  on conflict (campus_id, lower(name)) do update
     set is_active        = true,
         is_custody_point = excluded.is_custody_point
  returning id
)
-- Anything else on the Main Campus (the old generic list) is retired.
update public.campus_locations cl
   set is_active = false, is_custody_point = false
  from main
 where cl.campus_id = main.id
   and lower(cl.name) not in (select lower(name) from wanted)
   and (cl.is_active or cl.is_custody_point);

-- -----------------------------------------------------------------------------
-- Claim office: UCSS, not OSAS (only replaces the old default value).
-- -----------------------------------------------------------------------------
update public.system_settings
   set value = '"University Civil Security Services (UCSS) Office, CvSU Main Campus"'
 where key = 'claim_office'
   and value = '"Office of Student Affairs and Services (OSAS)"';
