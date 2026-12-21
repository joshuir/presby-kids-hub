-- Refuse orders for products the CMS marks as Sold (availability = sold). Prices stay server-side: price = what the customer pays.
CREATE OR REPLACE FUNCTION public.cm_order_create(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  st jsonb := kh_private.cm_settings();
  prods jsonb;
  it jsonb; prod jsonb; cw jsonb;
  items jsonb := '[]'::jsonb;
  need jsonb := '{}'::jsonb;
  k text; have int;
  sub numeric := 0; fee numeric := 0; free_over numeric;
  nm text := btrim(coalesce(p #>> '{customer,name}', ''));
  ph text := btrim(coalesce(p #>> '{customer,phone}', ''));
  em text := lower(btrim(coalesce(p #>> '{customer,email}', '')));
  meth text := coalesce(p #>> '{fulfilment,method}', '');
  area text := btrim(coalesce(p #>> '{fulfilment,area}', ''));
  addr text := btrim(coalesce(p #>> '{fulfilment,address}', ''));
  point text := btrim(coalesce(p #>> '{fulfilment,point}', ''));
  prov text := coalesce(p ->> 'provider', '');
  cid text := coalesce(p ->> 'clientId', '');
  cur text := coalesce(nullif(st ->> 'shopCurrency', ''), 'GHS');
  r text; oid uuid; qty int; unit numeric; ok boolean;
begin
  perform kh_private.cm_expire_stale();
  if length(nm) < 2 or length(nm) > 80 then raise exception 'Please enter your full name.'; end if;
  if length(regexp_replace(ph, '[^0-9]', '', 'g')) not between 9 and 15 then raise exception 'Please enter a valid phone number.'; end if;
  if em <> '' and em !~ '^[^@\s]+@[^@\s]+\.[a-z]{2,}$' then raise exception 'Please enter a valid email address.'; end if;
  if length(cid) < 8 or length(cid) > 64 then raise exception 'Invalid request'; end if;
  if (select count(*) from kh_private.cm_orders where client_id = cid and created_at > now() - interval '10 minutes') >= 5 then
    raise exception 'You''ve placed several orders just now — please wait a few minutes.';
  end if;
  if (select count(*) from kh_private.cm_orders where created_at > now() - interval '1 minute') > 60 then
    raise exception 'The shop is very busy — please try again in a minute.';
  end if;
  if jsonb_typeof(p -> 'items') <> 'array' or jsonb_array_length(p -> 'items') not between 1 and 30 then raise exception 'Your bag is empty.'; end if;

  -- lock the catalogue so two orders can't take the same last item
  select d.value into prods from kh_private.docs d where d.key = 'col/cm.products' for update;
  if prods is null then raise exception 'The shop is not open yet.'; end if;

  for it in select * from jsonb_array_elements(p -> 'items') loop
    qty := coalesce((it ->> 'qty')::int, 0);
    if qty < 1 or qty > 20 then raise exception 'Invalid quantity.'; end if;
    select e into prod from jsonb_array_elements(prods) e where e ->> 'id' = it ->> 'productId' and e ->> 'status' = 'published';
    if prod is null then raise exception 'An item in your bag is no longer available.'; end if;
    -- CMS 'Sold' (availability) closes ordering even while stock numbers remain
    if coalesce(prod ->> 'availability', 'available') = 'sold' then raise exception '% is sold out.', prod ->> 'name'; end if;
    select c into cw from jsonb_array_elements(prod -> 'colorways') c where c ->> 'name' = it ->> 'colour';
    if cw is null then raise exception '% is no longer available in %.', prod ->> 'name', it ->> 'colour'; end if;
    select exists (select 1 from jsonb_array_elements_text(prod -> 'sizes') z where z = it ->> 'size') into ok;
    if not ok then raise exception '% is not made in size %.', prod ->> 'name', it ->> 'size'; end if;
    k := (prod ->> 'id') || '|' || (it ->> 'size');
    need := jsonb_set(need, array[k], to_jsonb(coalesce((need ->> k)::int, 0) + qty));
    have := coalesce((prod -> 'stock' ->> (it ->> 'size'))::int, 0);
    if (need ->> k)::int > have then
      raise exception 'Only % left of % in size %.', greatest(have, 0), prod ->> 'name', it ->> 'size';
    end if;
    unit := (prod ->> 'price')::numeric;
    sub := sub + unit * qty;
    items := items || jsonb_build_object('productId', prod ->> 'id', 'name', prod ->> 'name', 'colour', cw ->> 'name', 'hex', cw ->> 'hex',
      'size', it ->> 'size', 'qty', qty, 'unit', unit, 'line', unit * qty, 'image', coalesce(cw ->> 'frontImage', ''));
  end loop;

  if meth = 'delivery' then
    if coalesce(st ->> 'shopDelivery', 'yes') = 'no' then raise exception 'Delivery is not available at the moment — please choose collection.'; end if;
    select l.fee into fee from kh_private.cm_lines(coalesce(st -> 'deliveryAreas', '["Accra (central)|25","Greater Accra (outer)|40","Tema|45","Rest of Ghana (courier)|70"]'::jsonb)) l where l.name = area;
    if not found then raise exception 'Please choose a delivery area.'; end if;
    fee := coalesce(fee, 0);
    if length(addr) < 6 then raise exception 'Please enter a delivery address.'; end if;
    free_over := nullif(regexp_replace(coalesce(st ->> 'freeDeliveryOver', '500'), '[^0-9.]', '', 'g'), '')::numeric;
    if free_over is not null and free_over > 0 and sub >= free_over then fee := 0; end if;
  elsif meth = 'collection' then
    if not exists (select 1 from kh_private.cm_lines(coalesce(st -> 'collectionPoints', '["Children''s Wing reception — Sundays after service","Church office — Mon–Fri, 9am–4pm"]'::jsonb)) l where l.name = point) then
      raise exception 'Please choose where to collect your order.';
    end if;
  else
    raise exception 'Please choose delivery or collection.';
  end if;

  if prov = 'paystack' and coalesce(st ->> 'payPaystack', 'yes') = 'no' then raise exception 'Paystack is not available.';
  elsif prov = 'flutterwave' and coalesce(st ->> 'payFlutterwave', 'yes') = 'no' then raise exception 'Flutterwave is not available.';
  elsif prov = 'later' and coalesce(st ->> 'payLater', 'yes') = 'no' then raise exception 'Pay on collection is not available.';
  elsif prov not in ('paystack', 'flutterwave', 'later') then raise exception 'Please choose how to pay.';
  end if;

  -- reserve stock
  for k in select jsonb_object_keys(need) loop
    update kh_private.docs d set value = (
      select jsonb_agg(case when e ->> 'id' = split_part(k, '|', 1)
        then jsonb_set(e, array['stock', split_part(k, '|', 2)], to_jsonb(coalesce((e -> 'stock' ->> split_part(k, '|', 2))::int, 0) - (need ->> k)::int))
        else e end order by n)
      from jsonb_array_elements(d.value) with ordinality t(e, n)),
      version = version + 1, updated_at = now()
    where d.key = 'col/cm.products';
  end loop;

  loop
    r := 'CM-' || upper(substr(translate(encode(extensions.gen_random_bytes(8), 'base64'), '+/=0O1Il', ''), 1, 6));
    exit when length(r) = 9 and not exists (select 1 from kh_private.cm_orders where ref = r);
  end loop;

  insert into kh_private.cm_orders(ref, customer, items, subtotal, delivery_fee, total, currency, fulfilment, pay_provider, pay_status, client_id, history)
  values (r, jsonb_build_object('name', nm, 'phone', ph, 'email', em), items, sub, fee, sub + fee, cur,
    jsonb_build_object('method', meth, 'area', case when meth = 'delivery' then area end, 'address', case when meth = 'delivery' then addr end,
      'point', case when meth = 'collection' then point end, 'notes', left(btrim(coalesce(p #>> '{fulfilment,notes}', '')), 300)),
    prov, case when prov = 'later' then 'due' else 'pending' end, cid,
    jsonb_build_array(jsonb_build_object('at', now(), 'by', 'customer', 'note', 'Order placed')))
  returning id into oid;

  return jsonb_build_object('ref', r, 'total', sub + fee, 'currency', cur, 'provider', prov,
    'mode', coalesce(nullif(st ->> 'paymentMode', ''), 'test'), 'email', em, 'name', nm, 'phone', ph);
end $function$;
