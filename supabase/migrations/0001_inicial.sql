-- =========================================================
-- Smashing Buu — estructura inicial de la base de datos
-- Se corre una sola vez en el "SQL Editor" de Supabase.
-- =========================================================

-- ---------- Categorías del menú ----------
create table public.categorias (
  id        text primary key,                 -- ej.: 'fase-1'
  nombre    text not null,                    -- ej.: 'Fase 1'
  orden     integer not null default 0,       -- orden en el menú (menor = primero)
  nivel_ki  smallint check (nivel_ki between 1 and 3)  -- llamas de ki (null = sin llamas)
);

-- ---------- Productos ----------
create table public.productos (
  id            text primary key,             -- ej.: 'gohan'
  nombre        text not null,
  descripcion   text not null default '',
  precio        integer not null check (precio >= 0),   -- en pesos, sin decimales
  categoria_id  text not null references public.categorias (id),
  imagen        text not null,                -- ruta de la foto, ej.: '/img/gohan.webp'
  disponible    boolean not null default true,  -- false = agotado / pausado
  orden         integer not null default 0,
  creado_en     timestamptz not null default now()
);

create index productos_categoria_idx on public.productos (categoria_id);

-- ---------- Pedidos ----------
create table public.pedidos (
  id                  bigint generated always as identity primary key,  -- número de pedido
  creado_en           timestamptz not null default now(),
  estado              text not null default 'nuevo'
                      check (estado in ('nuevo', 'en_preparacion', 'listo', 'en_camino', 'entregado', 'cancelado')),

  cliente_nombre      text not null check (char_length(cliente_nombre) between 2 and 60),
  cliente_telefono    text not null check (cliente_telefono ~ '^[0-9]{8,13}$'),

  entrega             text not null check (entrega in ('delivery', 'take-away')),
  direccion           text,
  referencia          text,

  cuando              text not null check (cuando in ('ya', 'programado')),
  horario_programado  smallint check (horario_programado between 0 and 1440),  -- minutos desde la medianoche

  pago                text not null check (pago in ('efectivo', 'transferencia', 'mercadopago')),
  paga_con            integer check (paga_con >= 0),   -- efectivo: con cuánto paga (null = justo)
  pagado              boolean not null default false,  -- se marca desde el panel (o por MercadoPago)

  aclaraciones        text,
  subtotal            integer not null check (subtotal >= 0),
  envio               integer not null default 0 check (envio >= 0),
  total               integer not null check (total >= 0),

  -- reglas que tienen que cumplirse siempre
  constraint delivery_con_direccion check (entrega <> 'delivery' or direccion is not null),
  constraint programado_con_horario check (cuando <> 'programado' or horario_programado is not null)
);

create index pedidos_creado_en_idx on public.pedidos (creado_en desc);
create index pedidos_estado_idx on public.pedidos (estado);

-- ---------- Productos de cada pedido ----------
-- Se guarda una "foto" del nombre y el precio al momento de la compra:
-- si mañana cambia el precio, el pedido viejo no cambia.
create table public.pedido_items (
  id               bigint generated always as identity primary key,
  pedido_id        bigint not null references public.pedidos (id) on delete cascade,
  producto_id      text references public.productos (id) on delete set null,
  nombre           text not null,
  precio_unitario  integer not null check (precio_unitario >= 0),
  cantidad         integer not null check (cantidad between 1 and 20),
  comentario       text
);

create index pedido_items_pedido_idx on public.pedido_items (pedido_id);

-- =========================================================
-- Seguridad (RLS = "Row Level Security", seguridad por filas)
-- Con RLS activado, nadie puede leer ni escribir una tabla
-- salvo que una "política" lo permita.
-- La llave SECRETA (que usa solo nuestro servidor) se saltea RLS.
-- =========================================================
alter table public.categorias   enable row level security;
alter table public.productos    enable row level security;
alter table public.pedidos      enable row level security;
alter table public.pedido_items enable row level security;

-- El menú es público: cualquiera puede LEER categorías y productos.
create policy "menu publico: leer categorias" on public.categorias
  for select to anon, authenticated using (true);

create policy "menu publico: leer productos" on public.productos
  for select to anon, authenticated using (true);

-- Pedidos: SIN políticas públicas. Los guarda únicamente nuestro servidor
-- (con la llave secreta), que antes recalcula precios y valida todo.
-- Más adelante se suma el acceso del personal (cocina / repartidores) con login.
