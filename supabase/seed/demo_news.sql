-- DEMO news stories for testing the website layout.
--
-- These are generic, evergreen pieces written only to fill the layout. They
-- report NO real events and name no real people, so they cannot be mistaken
-- for news. Every story has the author "Demo Newsroom" and a slug starting
-- with "demo-". They have no photos (the site shows its placeholder); upload a
-- few pictures in Admin -> News to see how real photos look.
--
-- Run once in the Supabase SQL Editor. Safe to run again (existing slugs are skipped).
--
-- TO REMOVE THEM LATER, run this single line:
--   delete from public.news_articles where author_name = 'Demo Newsroom';

insert into public.categories (name, slug) values
  ('Local',         'local'),
  ('Politics',      'politics'),
  ('Business',      'business'),
  ('Sports',        'sports'),
  ('Entertainment', 'entertainment'),
  ('Health',        'health')
on conflict (slug) do nothing;

insert into public.news_articles
  (slug, title, excerpt, body_html, category_id, author_name, image_alt, status, published_at, is_featured, is_trending)
select v.slug, v.title, v.excerpt, v.body_html, c.id, 'Demo Newsroom', '', 'published', now() - v.age, v.is_featured, v.is_trending
from (values
  ('demo-plan-your-week-around-the-timetable',
   'Plan your listening week around the Angel 96.1 FM timetable',
   'A quick guide to fitting your favourite shows into a busy week, whether you listen at home, at work or on the move.',
   '<p>Radio fits into the gaps of a busy day. This short guide shows how to build a listening routine around the weekly timetable.</p><h2>Mornings</h2><p>Start with the breakfast show for headlines, weather and music while you get ready.</p><h2>On the move</h2><p>Drive-time programmes are made for the commute, with short news updates and plenty of music.</p><ul><li>Pick two shows you never want to miss.</li><li>Set a reminder on your phone.</li><li>Tell a friend to tune in with you.</li></ul><p>This is demo text used to test the page layout.</p>',
   'local', interval '3 hours', true, false),

  ('demo-five-tips-for-a-stress-free-commute',
   'Five tips for a stress-free commute',
   'Small habits that make the daily trip shorter, calmer and more enjoyable.',
   '<p>Whatever route you take, a few simple habits can make the journey easier.</p><ol><li>Leave ten minutes earlier than you think you need to.</li><li>Check your route before you set off.</li><li>Keep water and a small snack in your bag.</li><li>Download a playlist or tune in to the radio.</li><li>Plan one thing to look forward to at the end of the trip.</li></ol><blockquote>The best commute is the one you are prepared for.</blockquote><p>This is demo text used to test the page layout.</p>',
   'local', interval '9 hours', false, true),

  ('demo-how-to-start-a-small-savings-habit',
   'How to start a small savings habit that lasts',
   'You do not need a big salary to save. Start small, automate it and keep going.',
   '<p>Saving is a habit before it is an amount. Starting with a very small sum makes the habit easier to keep.</p><h2>Start small</h2><p>Choose an amount you will not miss and set it aside on the same day each week.</p><h2>Keep it out of sight</h2><p>Money you cannot see is harder to spend. Use a separate wallet or account.</p><p>This is demo text used to test the page layout.</p>',
   'business', interval '1 day 2 hours', false, true),

  ('demo-what-makes-a-good-community-meeting',
   'What makes a good community meeting?',
   'Clear agendas, short speeches and a chance for everyone to be heard.',
   '<p>Community meetings work best when people know why they are there and what will be decided.</p><ul><li>Share the agenda in advance.</li><li>Keep each speaker to a few minutes.</li><li>Write down decisions and who will act on them.</li></ul><p>This is demo text used to test the page layout.</p>',
   'politics', interval '1 day 8 hours', false, false),

  ('demo-warm-up-routine-before-weekend-football',
   'A simple warm-up routine before weekend football',
   'Ten minutes of preparation can help you enjoy the game and reduce the chance of a strain.',
   '<p>Before the whistle, give your body a few minutes to get ready.</p><h2>A ten-minute routine</h2><ol><li>Light jogging for three minutes.</li><li>Leg swings and hip circles.</li><li>A few short sprints.</li><li>Gentle stretches for calves and hamstrings.</li></ol><p>This is demo text used to test the page layout.</p>',
   'sports', interval '2 days 1 hour', false, true),

  ('demo-why-we-love-a-throwback-playlist',
   'Why we all love a good throwback playlist',
   'Songs from years ago can bring back a place, a season or a person in seconds.',
   '<p>Music is closely tied to memory. A single chorus can take you straight back to a particular time in your life.</p><p>That is why throwback shows are so popular: they let listeners share the same memories together.</p><p>This is demo text used to test the page layout.</p>',
   'entertainment', interval '2 days 10 hours', false, false),

  ('demo-drinking-enough-water-in-hot-weather',
   'Drinking enough water in hot weather',
   'Simple reminders to stay hydrated through the day.',
   '<p>When it is hot, the body loses water faster. Drinking small amounts regularly works better than drinking a lot at once.</p><ul><li>Carry a bottle with you.</li><li>Drink a glass with every meal.</li><li>Pale yellow urine is a good sign you are drinking enough.</li></ul><p>This is general information for the layout test, not medical advice.</p>',
   'health', interval '3 days 4 hours', false, false),

  ('demo-small-shops-and-the-art-of-good-service',
   'Small shops and the art of good service',
   'Why a friendly greeting and a fair price keep customers coming back.',
   '<p>Neighbourhood shops succeed on trust. Customers return to places where they are recognised, treated fairly and helped when something goes wrong.</p><p>This is demo text used to test the page layout.</p>',
   'business', interval '3 days 12 hours', false, false),

  ('demo-the-joy-of-a-long-sunday-lunch',
   'The joy of a long Sunday lunch',
   'Good food, good company and nowhere else to be.',
   '<p>Few things slow the week down like a Sunday lunch with family and friends. Everyone brings a dish, and the conversation lasts longer than the meal.</p><p>This is demo text used to test the page layout.</p>',
   'local', interval '4 days 3 hours', false, false),

  ('demo-training-tips-for-your-first-5k',
   'Training tips for your first 5K',
   'A gentle plan for beginners: walk, jog, rest and repeat.',
   '<p>Your first 5K is a goal anyone can work towards. Begin by mixing walking with short jogs, three days a week.</p><p>Add a little more jogging each week, and rest the day after every session.</p><p>This is demo text used to test the page layout.</p>',
   'sports', interval '4 days 14 hours', false, false),

  ('demo-keeping-your-phone-battery-healthy',
   'Keeping your phone battery healthy for longer',
   'Everyday charging habits that help batteries last.',
   '<p>Heat is the biggest enemy of phone batteries. Keep your phone out of direct sun and avoid charging it under a pillow.</p><p>This is demo text used to test the page layout.</p>',
   'entertainment', interval '5 days 6 hours', false, false),

  ('demo-asking-better-questions-at-community-forums',
   'Asking better questions at community forums',
   'A good question can change the whole conversation.',
   '<p>Short, specific questions get better answers than long speeches. Say who your question is for, and what you hope to learn.</p><p>This is demo text used to test the page layout.</p>',
   'politics', interval '5 days 16 hours', false, false)
) as v(slug, title, excerpt, body_html, cat_slug, age, is_featured, is_trending)
join public.categories c on c.slug = v.cat_slug
on conflict (slug) do nothing;
