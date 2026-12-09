-- Starter lender list: names only, approved so LOs can review them right away.
-- Fill in NMLS IDs, channels, products and states from the admin page.
-- This is a draft list. Some of these may have merged, renamed or left the
-- broker channel; reject or edit any that are out of date.
insert into public.lenders (name, status) values
  ('UWM', 'approved'),
  ('Rocket Pro TPO', 'approved'),
  ('Pennymac TPO', 'approved'),
  ('Newrez Wholesale', 'approved'),
  ('Kind Lending', 'approved'),
  ('Plaza Home Mortgage', 'approved'),
  ('Provident Funding', 'approved'),
  ('Freedom Mortgage', 'approved'),
  ('Sun West Mortgage', 'approved'),
  ('Carrington Mortgage Services', 'approved'),
  ('AmWest Funding', 'approved'),
  ('The Loan Store', 'approved'),
  ('JMAC Lending', 'approved'),
  ('NewFi Lending', 'approved'),
  ('Arc Home', 'approved'),
  ('Angel Oak Mortgage Solutions', 'approved'),
  ('Acra Lending', 'approved'),
  ('Deephaven Mortgage', 'approved'),
  ('NQM Funding', 'approved'),
  ('Defy Mortgage', 'approved'),
  ('HomeXpress Mortgage', 'approved'),
  ('Change Wholesale', 'approved'),
  ('A&D Mortgage', 'approved'),
  ('Oaktree Funding', 'approved'),
  ('Champions Funding', 'approved'),
  ('Emporium TPO', 'approved'),
  ('Logan Finance', 'approved'),
  ('Spring EQ', 'approved'),
  ('Figure', 'approved'),
  ('Kiavi', 'approved'),
  ('Lima One Capital', 'approved'),
  ('Visio Lending', 'approved')
on conflict do nothing;
