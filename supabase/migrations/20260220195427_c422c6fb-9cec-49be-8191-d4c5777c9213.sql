-- Corrigir módulos salvos com hífen para underscore (padrão correto)
UPDATE public.permissoes_usuario
SET modulos = array_replace(
  array_replace(
    array_replace(
      modulos,
      'fila-regulacao', 'fila_regulacao'
    ),
    'solicitacao-viagem', 'solicitacao_viagem'
  ),
  'programacao-viagem', 'programacao_viagem'
)
WHERE modulos && ARRAY['fila-regulacao', 'solicitacao-viagem', 'programacao-viagem'];