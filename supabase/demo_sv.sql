-- Resident Hub – adds Swedish text to the EXISTING demo content (staging only).
-- Run once after 20261201000400_bilingual.sql if you already ran demo.sql.
update public.notices set
  title_sv = 'Underhåll i tvättstugan',
  body_sv  = 'Torktumlaren får sin årliga service nästa fredag 08.00–12.00. Tvättstugan är stängd under tiden och berörda bokningar har meddelats.'
where title = 'Laundry room maintenance';
update public.notices set
  title_sv = 'Städdag på gården',
  body_sv  = 'Vi städar gården, cykelrummet och förråden tillsammans på lördag 10.00–13.00. Kaffe efteråt i föreningslokalen.'
where title = 'Cleaning day in the courtyard';
update public.notices set
  title_sv = 'Trappstädning varje tisdag förmiddag',
  body_sv  = 'Ställ gärna dörrmattor och skor inne i lägenheten på tisdagar så att städarna kan tvätta golven.'
where title = 'Stairwell cleaning every Tuesday morning';
update public.notices set
  title_sv = 'Nya kärl för matavfall',
  body_sv  = 'Bruna kärl för matavfall finns nu i soprummet. Papperspåsar finns gratis vid ingången.'
where title = 'New recycling bins for food waste';
update public.meetings set
  title_sv = 'Årsstämma',
  agenda_sv = E'1. Mötets öppnande\n2. Val av ordförande och sekreterare\n3. Årsredovisning och revisionsberättelse\n4. Ansvarsfrihet för styrelsen\n5. Avgifter nästa år\n6. Val av styrelseledamöter\n7. Motioner från medlemmar\n8. Mötets avslutande'
where title = 'Annual meeting (årsstämma)';
update public.meetings set
  title_sv = 'Informationskväll: nya tvättmaskiner',
  agenda_sv = E'1. Varför vi byter maskiner\n2. Offerter och kostnader\n3. Frågor'
where title = 'Information evening: new laundry machines';
update public.meeting_minutes set
  title_sv = 'Styrelsemöte, oktober',
  summary_sv = 'Styrelsen beslutade att serva torktumlaren, godkände budgeten för nya kärl för matavfall och diskuterade parkeringsreglerna.'
where title = 'Board meeting, October';
update public.meeting_minutes set
  title_sv = 'Årsstämma',
  summary_sv = 'Stämman godkände årsredovisningen, beviljade styrelsen ansvarsfrihet och valde Erik Lindqvist till ordförande.'
where title = 'Annual meeting (årsstämma)';
