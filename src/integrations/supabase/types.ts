export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      aplicacoes_vacinacao: {
        Row: {
          aplicador_id: string | null
          campanha_id: string | null
          created_at: string | null
          data_aplicacao: string | null
          dose: string | null
          id: string
          municipio_id: string
          observacoes: string | null
          paciente_id: string
          posto_id: string | null
          vacina_id: string
        }
        Insert: {
          aplicador_id?: string | null
          campanha_id?: string | null
          created_at?: string | null
          data_aplicacao?: string | null
          dose?: string | null
          id?: string
          municipio_id: string
          observacoes?: string | null
          paciente_id: string
          posto_id?: string | null
          vacina_id: string
        }
        Update: {
          aplicador_id?: string | null
          campanha_id?: string | null
          created_at?: string | null
          data_aplicacao?: string | null
          dose?: string | null
          id?: string
          municipio_id?: string
          observacoes?: string | null
          paciente_id?: string
          posto_id?: string | null
          vacina_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "aplicacoes_vacinacao_aplicador_id_fkey"
            columns: ["aplicador_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aplicacoes_vacinacao_campanha_id_fkey"
            columns: ["campanha_id"]
            isOneToOne: false
            referencedRelation: "campanhas_vacinacao"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aplicacoes_vacinacao_municipio_id_fkey"
            columns: ["municipio_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aplicacoes_vacinacao_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aplicacoes_vacinacao_posto_id_fkey"
            columns: ["posto_id"]
            isOneToOne: false
            referencedRelation: "postos_saude"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aplicacoes_vacinacao_vacina_id_fkey"
            columns: ["vacina_id"]
            isOneToOne: false
            referencedRelation: "vacinas"
            referencedColumns: ["id"]
          },
        ]
      }
      atendimentos: {
        Row: {
          created_at: string | null
          data_atendimento: string | null
          especialidade: string | null
          id: string
          municipio_id: string
          observacoes: string | null
          paciente_id: string
          posto_id: string | null
          profissional_id: string | null
          status: string | null
          tipo: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          data_atendimento?: string | null
          especialidade?: string | null
          id?: string
          municipio_id: string
          observacoes?: string | null
          paciente_id: string
          posto_id?: string | null
          profissional_id?: string | null
          status?: string | null
          tipo?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          data_atendimento?: string | null
          especialidade?: string | null
          id?: string
          municipio_id?: string
          observacoes?: string | null
          paciente_id?: string
          posto_id?: string | null
          profissional_id?: string | null
          status?: string | null
          tipo?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "atendimentos_municipio_id_fkey"
            columns: ["municipio_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atendimentos_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atendimentos_posto_id_fkey"
            columns: ["posto_id"]
            isOneToOne: false
            referencedRelation: "postos_saude"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atendimentos_profissional_id_fkey"
            columns: ["profissional_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          acao: string
          created_at: string | null
          dados_anteriores: Json | null
          dados_novos: Json | null
          id: string
          ip_address: string | null
          municipio_id: string | null
          registro_id: string | null
          tabela: string | null
          usuario_id: string | null
        }
        Insert: {
          acao: string
          created_at?: string | null
          dados_anteriores?: Json | null
          dados_novos?: Json | null
          id?: string
          ip_address?: string | null
          municipio_id?: string | null
          registro_id?: string | null
          tabela?: string | null
          usuario_id?: string | null
        }
        Update: {
          acao?: string
          created_at?: string | null
          dados_anteriores?: Json | null
          dados_novos?: Json | null
          id?: string
          ip_address?: string | null
          municipio_id?: string | null
          registro_id?: string | null
          tabela?: string | null
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_municipio_id_fkey"
            columns: ["municipio_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      campanhas_vacinacao: {
        Row: {
          ativo: boolean | null
          created_at: string | null
          data_fim: string | null
          data_inicio: string | null
          descricao: string | null
          id: string
          municipio_id: string
          nome: string
        }
        Insert: {
          ativo?: boolean | null
          created_at?: string | null
          data_fim?: string | null
          data_inicio?: string | null
          descricao?: string | null
          id?: string
          municipio_id: string
          nome: string
        }
        Update: {
          ativo?: boolean | null
          created_at?: string | null
          data_fim?: string | null
          data_inicio?: string | null
          descricao?: string | null
          id?: string
          municipio_id?: string
          nome?: string
        }
        Relationships: [
          {
            foreignKeyName: "campanhas_vacinacao_municipio_id_fkey"
            columns: ["municipio_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["id"]
          },
        ]
      }
      config_cabecalho: {
        Row: {
          cnpj: string | null
          created_at: string | null
          email: string | null
          endereco: string | null
          id: string
          info_adicional: string | null
          logo_url: string | null
          municipio_id: string
          nome_prefeitura: string | null
          telefone: string | null
          updated_at: string | null
        }
        Insert: {
          cnpj?: string | null
          created_at?: string | null
          email?: string | null
          endereco?: string | null
          id?: string
          info_adicional?: string | null
          logo_url?: string | null
          municipio_id: string
          nome_prefeitura?: string | null
          telefone?: string | null
          updated_at?: string | null
        }
        Update: {
          cnpj?: string | null
          created_at?: string | null
          email?: string | null
          endereco?: string | null
          id?: string
          info_adicional?: string | null
          logo_url?: string | null
          municipio_id?: string
          nome_prefeitura?: string | null
          telefone?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      credenciais_governamentais: {
        Row: {
          ambiente: string
          api_key: string | null
          api_secret: string | null
          certificado_base64: string | null
          certificado_nome: string | null
          certificado_validade: string | null
          created_at: string
          id: string
          municipio_id: string
          nome_sistema: string
          observacoes: string | null
          status_integracao: string
          tipo_sistema: string
          ultima_verificacao: string | null
          updated_at: string
          url_endpoint: string | null
        }
        Insert: {
          ambiente?: string
          api_key?: string | null
          api_secret?: string | null
          certificado_base64?: string | null
          certificado_nome?: string | null
          certificado_validade?: string | null
          created_at?: string
          id?: string
          municipio_id: string
          nome_sistema: string
          observacoes?: string | null
          status_integracao?: string
          tipo_sistema?: string
          ultima_verificacao?: string | null
          updated_at?: string
          url_endpoint?: string | null
        }
        Update: {
          ambiente?: string
          api_key?: string | null
          api_secret?: string | null
          certificado_base64?: string | null
          certificado_nome?: string | null
          certificado_validade?: string | null
          created_at?: string
          id?: string
          municipio_id?: string
          nome_sistema?: string
          observacoes?: string | null
          status_integracao?: string
          tipo_sistema?: string
          ultima_verificacao?: string | null
          updated_at?: string
          url_endpoint?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "credenciais_governamentais_municipio_id_fkey"
            columns: ["municipio_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["id"]
          },
        ]
      }
      credenciais_logs: {
        Row: {
          created_at: string
          credencial_id: string
          detalhes: Json | null
          id: string
          mensagem: string | null
          municipio_id: string
          status: string
          tipo: string
        }
        Insert: {
          created_at?: string
          credencial_id: string
          detalhes?: Json | null
          id?: string
          mensagem?: string | null
          municipio_id: string
          status?: string
          tipo?: string
        }
        Update: {
          created_at?: string
          credencial_id?: string
          detalhes?: Json | null
          id?: string
          mensagem?: string | null
          municipio_id?: string
          status?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "credenciais_logs_credencial_id_fkey"
            columns: ["credencial_id"]
            isOneToOne: false
            referencedRelation: "credenciais_governamentais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credenciais_logs_municipio_id_fkey"
            columns: ["municipio_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["id"]
          },
        ]
      }
      dispensacoes: {
        Row: {
          created_at: string | null
          data_dispensacao: string | null
          dispensado_por: string | null
          id: string
          medicamento_id: string
          municipio_id: string
          observacoes: string | null
          paciente_id: string
          posto_id: string | null
          quantidade: number
        }
        Insert: {
          created_at?: string | null
          data_dispensacao?: string | null
          dispensado_por?: string | null
          id?: string
          medicamento_id: string
          municipio_id: string
          observacoes?: string | null
          paciente_id: string
          posto_id?: string | null
          quantidade: number
        }
        Update: {
          created_at?: string | null
          data_dispensacao?: string | null
          dispensado_por?: string | null
          id?: string
          medicamento_id?: string
          municipio_id?: string
          observacoes?: string | null
          paciente_id?: string
          posto_id?: string | null
          quantidade?: number
        }
        Relationships: [
          {
            foreignKeyName: "dispensacoes_dispensado_por_fkey"
            columns: ["dispensado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dispensacoes_medicamento_id_fkey"
            columns: ["medicamento_id"]
            isOneToOne: false
            referencedRelation: "medicamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dispensacoes_municipio_id_fkey"
            columns: ["municipio_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dispensacoes_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dispensacoes_posto_id_fkey"
            columns: ["posto_id"]
            isOneToOne: false
            referencedRelation: "postos_saude"
            referencedColumns: ["id"]
          },
        ]
      }
      especialidades_policlinica: {
        Row: {
          ativo: boolean | null
          codigo: string
          created_at: string | null
          id: string
          municipio_id: string
          nome: string
        }
        Insert: {
          ativo?: boolean | null
          codigo: string
          created_at?: string | null
          id?: string
          municipio_id: string
          nome: string
        }
        Update: {
          ativo?: boolean | null
          codigo?: string
          created_at?: string | null
          id?: string
          municipio_id?: string
          nome?: string
        }
        Relationships: [
          {
            foreignKeyName: "especialidades_policlinica_municipio_id_fkey"
            columns: ["municipio_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["id"]
          },
        ]
      }
      esus_configuracao: {
        Row: {
          ativo: boolean | null
          cnes_padrao: string | null
          competencia_atual: string | null
          created_at: string | null
          id: string
          municipio_id: string
          token_acesso: string | null
          ultima_sincronizacao: string | null
          updated_at: string | null
          url_servidor: string | null
        }
        Insert: {
          ativo?: boolean | null
          cnes_padrao?: string | null
          competencia_atual?: string | null
          created_at?: string | null
          id?: string
          municipio_id: string
          token_acesso?: string | null
          ultima_sincronizacao?: string | null
          updated_at?: string | null
          url_servidor?: string | null
        }
        Update: {
          ativo?: boolean | null
          cnes_padrao?: string | null
          competencia_atual?: string | null
          created_at?: string | null
          id?: string
          municipio_id?: string
          token_acesso?: string | null
          ultima_sincronizacao?: string | null
          updated_at?: string | null
          url_servidor?: string | null
        }
        Relationships: []
      }
      esus_sync_log: {
        Row: {
          created_at: string | null
          detalhes: Json | null
          erros: number | null
          id: string
          municipio_id: string
          solicitacoes_enviadas: number | null
          solicitacoes_retornadas: number | null
          tipo: string
        }
        Insert: {
          created_at?: string | null
          detalhes?: Json | null
          erros?: number | null
          id?: string
          municipio_id: string
          solicitacoes_enviadas?: number | null
          solicitacoes_retornadas?: number | null
          tipo: string
        }
        Update: {
          created_at?: string | null
          detalhes?: Json | null
          erros?: number | null
          id?: string
          municipio_id?: string
          solicitacoes_enviadas?: number | null
          solicitacoes_retornadas?: number | null
          tipo?: string
        }
        Relationships: []
      }
      evolucoes_clinicas: {
        Row: {
          anamnese: string | null
          assinatura_digital: boolean | null
          atendimento_id: string
          cid10: string | null
          conduta: string | null
          created_at: string | null
          exame_fisico: string | null
          hipotese_diagnostica: string | null
          id: string
          municipio_id: string
          profissional_crm: string | null
          profissional_id: string | null
          profissional_nome: string | null
        }
        Insert: {
          anamnese?: string | null
          assinatura_digital?: boolean | null
          atendimento_id: string
          cid10?: string | null
          conduta?: string | null
          created_at?: string | null
          exame_fisico?: string | null
          hipotese_diagnostica?: string | null
          id?: string
          municipio_id: string
          profissional_crm?: string | null
          profissional_id?: string | null
          profissional_nome?: string | null
        }
        Update: {
          anamnese?: string | null
          assinatura_digital?: boolean | null
          atendimento_id?: string
          cid10?: string | null
          conduta?: string | null
          created_at?: string | null
          exame_fisico?: string | null
          hipotese_diagnostica?: string | null
          id?: string
          municipio_id?: string
          profissional_crm?: string | null
          profissional_id?: string | null
          profissional_nome?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "evolucoes_clinicas_atendimento_id_fkey"
            columns: ["atendimento_id"]
            isOneToOne: false
            referencedRelation: "atendimentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evolucoes_clinicas_municipio_id_fkey"
            columns: ["municipio_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evolucoes_clinicas_profissional_id_fkey"
            columns: ["profissional_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      fila_regulacao: {
        Row: {
          created_at: string | null
          entrada_fila: string | null
          id: string
          municipio_id: string
          observacoes: string | null
          posicao: number | null
          prioridade: Database["public"]["Enums"]["prioridade_tipo"]
          saida_fila: string | null
          solicitacao_id: string
        }
        Insert: {
          created_at?: string | null
          entrada_fila?: string | null
          id?: string
          municipio_id: string
          observacoes?: string | null
          posicao?: number | null
          prioridade?: Database["public"]["Enums"]["prioridade_tipo"]
          saida_fila?: string | null
          solicitacao_id: string
        }
        Update: {
          created_at?: string | null
          entrada_fila?: string | null
          id?: string
          municipio_id?: string
          observacoes?: string | null
          posicao?: number | null
          prioridade?: Database["public"]["Enums"]["prioridade_tipo"]
          saida_fila?: string | null
          solicitacao_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fila_regulacao_municipio_id_fkey"
            columns: ["municipio_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fila_regulacao_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      medicamentos: {
        Row: {
          apresentacao: string | null
          codigo_ggrem: string | null
          created_at: string | null
          estoque: number | null
          estoque_minimo: number | null
          id: string
          municipio_id: string
          nome: string
          principio_ativo: string | null
          unidade: string | null
          updated_at: string | null
        }
        Insert: {
          apresentacao?: string | null
          codigo_ggrem?: string | null
          created_at?: string | null
          estoque?: number | null
          estoque_minimo?: number | null
          id?: string
          municipio_id: string
          nome: string
          principio_ativo?: string | null
          unidade?: string | null
          updated_at?: string | null
        }
        Update: {
          apresentacao?: string | null
          codigo_ggrem?: string | null
          created_at?: string | null
          estoque?: number | null
          estoque_minimo?: number | null
          id?: string
          municipio_id?: string
          nome?: string
          principio_ativo?: string | null
          unidade?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "medicamentos_municipio_id_fkey"
            columns: ["municipio_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["id"]
          },
        ]
      }
      movimentacoes_almoxarifado: {
        Row: {
          created_at: string | null
          data_movimentacao: string | null
          destinatario_id: string | null
          destinatario_nome: string | null
          destinatario_tipo: string | null
          fornecedor: string | null
          id: string
          municipio_id: string
          nota_fiscal: string | null
          observacoes: string | null
          produto_id: string
          quantidade: number
          responsavel_id: string | null
          tipo: Database["public"]["Enums"]["tipo_movimento"]
        }
        Insert: {
          created_at?: string | null
          data_movimentacao?: string | null
          destinatario_id?: string | null
          destinatario_nome?: string | null
          destinatario_tipo?: string | null
          fornecedor?: string | null
          id?: string
          municipio_id: string
          nota_fiscal?: string | null
          observacoes?: string | null
          produto_id: string
          quantidade: number
          responsavel_id?: string | null
          tipo: Database["public"]["Enums"]["tipo_movimento"]
        }
        Update: {
          created_at?: string | null
          data_movimentacao?: string | null
          destinatario_id?: string | null
          destinatario_nome?: string | null
          destinatario_tipo?: string | null
          fornecedor?: string | null
          id?: string
          municipio_id?: string
          nota_fiscal?: string | null
          observacoes?: string | null
          produto_id?: string
          quantidade?: number
          responsavel_id?: string | null
          tipo?: Database["public"]["Enums"]["tipo_movimento"]
        }
        Relationships: [
          {
            foreignKeyName: "movimentacoes_almoxarifado_municipio_id_fkey"
            columns: ["municipio_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimentacoes_almoxarifado_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos_almoxarifado"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimentacoes_almoxarifado_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      municipios: {
        Row: {
          ativo: boolean | null
          codigo_ibge: string
          created_at: string | null
          estado: string
          id: string
          nome: string
          plano: string | null
          updated_at: string | null
        }
        Insert: {
          ativo?: boolean | null
          codigo_ibge: string
          created_at?: string | null
          estado: string
          id?: string
          nome: string
          plano?: string | null
          updated_at?: string | null
        }
        Update: {
          ativo?: boolean | null
          codigo_ibge?: string
          created_at?: string | null
          estado?: string
          id?: string
          nome?: string
          plano?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      notificacoes_epidemiologicas: {
        Row: {
          cid10: string | null
          created_at: string | null
          data_notificacao: string | null
          data_sintomas: string | null
          doenca: string
          id: string
          municipio_id: string
          notificador_id: string | null
          observacoes: string | null
          paciente_id: string | null
          status: string | null
          updated_at: string | null
        }
        Insert: {
          cid10?: string | null
          created_at?: string | null
          data_notificacao?: string | null
          data_sintomas?: string | null
          doenca: string
          id?: string
          municipio_id: string
          notificador_id?: string | null
          observacoes?: string | null
          paciente_id?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          cid10?: string | null
          created_at?: string | null
          data_notificacao?: string | null
          data_sintomas?: string | null
          doenca?: string
          id?: string
          municipio_id?: string
          notificador_id?: string | null
          observacoes?: string | null
          paciente_id?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notificacoes_epidemiologicas_municipio_id_fkey"
            columns: ["municipio_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notificacoes_epidemiologicas_notificador_id_fkey"
            columns: ["notificador_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notificacoes_epidemiologicas_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes"
            referencedColumns: ["id"]
          },
        ]
      }
      pacientes: {
        Row: {
          ativo: boolean | null
          bairro: string | null
          cep: string | null
          cidade: string | null
          cns: string | null
          cpf: string | null
          created_at: string | null
          data_nascimento: string | null
          email: string | null
          endereco: string | null
          estado: string | null
          id: string
          municipio_id: string
          nome: string
          nome_mae: string | null
          posto_id: string | null
          sexo: Database["public"]["Enums"]["sexo_tipo"] | null
          telefone: string | null
          updated_at: string | null
        }
        Insert: {
          ativo?: boolean | null
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          cns?: string | null
          cpf?: string | null
          created_at?: string | null
          data_nascimento?: string | null
          email?: string | null
          endereco?: string | null
          estado?: string | null
          id?: string
          municipio_id: string
          nome: string
          nome_mae?: string | null
          posto_id?: string | null
          sexo?: Database["public"]["Enums"]["sexo_tipo"] | null
          telefone?: string | null
          updated_at?: string | null
        }
        Update: {
          ativo?: boolean | null
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          cns?: string | null
          cpf?: string | null
          created_at?: string | null
          data_nascimento?: string | null
          email?: string | null
          endereco?: string | null
          estado?: string | null
          id?: string
          municipio_id?: string
          nome?: string
          nome_mae?: string | null
          posto_id?: string | null
          sexo?: Database["public"]["Enums"]["sexo_tipo"] | null
          telefone?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pacientes_municipio_id_fkey"
            columns: ["municipio_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pacientes_posto_id_fkey"
            columns: ["posto_id"]
            isOneToOne: false
            referencedRelation: "postos_saude"
            referencedColumns: ["id"]
          },
        ]
      }
      permissoes_usuario: {
        Row: {
          created_at: string | null
          id: string
          modulos: string[]
          municipio_id: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          modulos?: string[]
          municipio_id: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          modulos?: string[]
          municipio_id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      portal_consultas_log: {
        Row: {
          cpf_hash: string
          created_at: string | null
          id: string
          ip_address: string | null
          municipio_id: string | null
        }
        Insert: {
          cpf_hash: string
          created_at?: string | null
          id?: string
          ip_address?: string | null
          municipio_id?: string | null
        }
        Update: {
          cpf_hash?: string
          created_at?: string | null
          id?: string
          ip_address?: string | null
          municipio_id?: string | null
        }
        Relationships: []
      }
      postos_saude: {
        Row: {
          ativo: boolean | null
          cnes: string | null
          created_at: string | null
          email: string | null
          endereco: string | null
          id: string
          municipio_id: string
          nome: string
          responsavel: string | null
          telefone: string | null
          updated_at: string | null
        }
        Insert: {
          ativo?: boolean | null
          cnes?: string | null
          created_at?: string | null
          email?: string | null
          endereco?: string | null
          id?: string
          municipio_id: string
          nome: string
          responsavel?: string | null
          telefone?: string | null
          updated_at?: string | null
        }
        Update: {
          ativo?: boolean | null
          cnes?: string | null
          created_at?: string | null
          email?: string | null
          endereco?: string | null
          id?: string
          municipio_id?: string
          nome?: string
          responsavel?: string | null
          telefone?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "postos_saude_municipio_id_fkey"
            columns: ["municipio_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["id"]
          },
        ]
      }
      prescricoes: {
        Row: {
          atendimento_id: string
          created_at: string | null
          descricao: string
          id: string
          municipio_id: string
          observacoes: string | null
          posologia: string | null
          profissional_id: string | null
          quantidade: string | null
          tipo: string | null
        }
        Insert: {
          atendimento_id: string
          created_at?: string | null
          descricao: string
          id?: string
          municipio_id: string
          observacoes?: string | null
          posologia?: string | null
          profissional_id?: string | null
          quantidade?: string | null
          tipo?: string | null
        }
        Update: {
          atendimento_id?: string
          created_at?: string | null
          descricao?: string
          id?: string
          municipio_id?: string
          observacoes?: string | null
          posologia?: string | null
          profissional_id?: string | null
          quantidade?: string | null
          tipo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "prescricoes_atendimento_id_fkey"
            columns: ["atendimento_id"]
            isOneToOne: false
            referencedRelation: "atendimentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescricoes_municipio_id_fkey"
            columns: ["municipio_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescricoes_profissional_id_fkey"
            columns: ["profissional_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      procedimentos: {
        Row: {
          ativo: boolean | null
          codigo: string
          complexidade: string | null
          created_at: string | null
          descricao: string
          grupo: string | null
          id: string
          municipio_id: string | null
          subgrupo: string | null
        }
        Insert: {
          ativo?: boolean | null
          codigo: string
          complexidade?: string | null
          created_at?: string | null
          descricao: string
          grupo?: string | null
          id?: string
          municipio_id?: string | null
          subgrupo?: string | null
        }
        Update: {
          ativo?: boolean | null
          codigo?: string
          complexidade?: string | null
          created_at?: string | null
          descricao?: string
          grupo?: string | null
          id?: string
          municipio_id?: string | null
          subgrupo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "procedimentos_municipio_id_fkey"
            columns: ["municipio_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["id"]
          },
        ]
      }
      produtos_almoxarifado: {
        Row: {
          categoria: string | null
          created_at: string | null
          estoque: number | null
          estoque_minimo: number | null
          id: string
          municipio_id: string
          nome: string
          unidade: string | null
          updated_at: string | null
        }
        Insert: {
          categoria?: string | null
          created_at?: string | null
          estoque?: number | null
          estoque_minimo?: number | null
          id?: string
          municipio_id: string
          nome: string
          unidade?: string | null
          updated_at?: string | null
        }
        Update: {
          categoria?: string | null
          created_at?: string | null
          estoque?: number | null
          estoque_minimo?: number | null
          id?: string
          municipio_id?: string
          nome?: string
          unidade?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "produtos_almoxarifado_municipio_id_fkey"
            columns: ["municipio_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          ativo: boolean | null
          avatar_url: string | null
          cpf: string | null
          created_at: string | null
          crm: string | null
          email: string
          especialidade: string | null
          id: string
          municipio_id: string | null
          nome: string
          posto_id: string | null
          primeiro_acesso: boolean | null
          role: Database["public"]["Enums"]["user_role"]
          telefone: string | null
          unidade_id: string | null
          updated_at: string | null
        }
        Insert: {
          ativo?: boolean | null
          avatar_url?: string | null
          cpf?: string | null
          created_at?: string | null
          crm?: string | null
          email: string
          especialidade?: string | null
          id: string
          municipio_id?: string | null
          nome: string
          posto_id?: string | null
          primeiro_acesso?: boolean | null
          role?: Database["public"]["Enums"]["user_role"]
          telefone?: string | null
          unidade_id?: string | null
          updated_at?: string | null
        }
        Update: {
          ativo?: boolean | null
          avatar_url?: string | null
          cpf?: string | null
          created_at?: string | null
          crm?: string | null
          email?: string
          especialidade?: string | null
          id?: string
          municipio_id?: string | null
          nome?: string
          posto_id?: string | null
          primeiro_acesso?: boolean | null
          role?: Database["public"]["Enums"]["user_role"]
          telefone?: string | null
          unidade_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_municipio_id_fkey"
            columns: ["municipio_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_posto_id_fkey"
            columns: ["posto_id"]
            isOneToOne: false
            referencedRelation: "postos_saude"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_unidade_id_fkey"
            columns: ["unidade_id"]
            isOneToOne: false
            referencedRelation: "unidades_saude"
            referencedColumns: ["id"]
          },
        ]
      }
      solicitacoes: {
        Row: {
          cid10: string | null
          cnes_executante: string | null
          cnes_solicitante: string | null
          competencia: string | null
          created_at: string | null
          data_agendamento: string | null
          data_solicitacao: string | null
          esus_erro: string | null
          esus_sincronizado: boolean | null
          esus_sincronizado_em: string | null
          hipotese_diagnostica: string | null
          id: string
          municipio_id: string
          numero_sisreg: string | null
          observacoes: string | null
          paciente_id: string
          posto_origem_id: string | null
          prioridade: Database["public"]["Enums"]["prioridade_tipo"]
          procedimento_id: string | null
          protocolo: string | null
          regulador_id: string | null
          retorno: boolean
          solicitante_id: string | null
          status: Database["public"]["Enums"]["status_solicitacao"]
          unidade_destino_id: string | null
          updated_at: string | null
        }
        Insert: {
          cid10?: string | null
          cnes_executante?: string | null
          cnes_solicitante?: string | null
          competencia?: string | null
          created_at?: string | null
          data_agendamento?: string | null
          data_solicitacao?: string | null
          esus_erro?: string | null
          esus_sincronizado?: boolean | null
          esus_sincronizado_em?: string | null
          hipotese_diagnostica?: string | null
          id?: string
          municipio_id: string
          numero_sisreg?: string | null
          observacoes?: string | null
          paciente_id: string
          posto_origem_id?: string | null
          prioridade?: Database["public"]["Enums"]["prioridade_tipo"]
          procedimento_id?: string | null
          protocolo?: string | null
          regulador_id?: string | null
          retorno?: boolean
          solicitante_id?: string | null
          status?: Database["public"]["Enums"]["status_solicitacao"]
          unidade_destino_id?: string | null
          updated_at?: string | null
        }
        Update: {
          cid10?: string | null
          cnes_executante?: string | null
          cnes_solicitante?: string | null
          competencia?: string | null
          created_at?: string | null
          data_agendamento?: string | null
          data_solicitacao?: string | null
          esus_erro?: string | null
          esus_sincronizado?: boolean | null
          esus_sincronizado_em?: string | null
          hipotese_diagnostica?: string | null
          id?: string
          municipio_id?: string
          numero_sisreg?: string | null
          observacoes?: string | null
          paciente_id?: string
          posto_origem_id?: string | null
          prioridade?: Database["public"]["Enums"]["prioridade_tipo"]
          procedimento_id?: string | null
          protocolo?: string | null
          regulador_id?: string | null
          retorno?: boolean
          solicitante_id?: string | null
          status?: Database["public"]["Enums"]["status_solicitacao"]
          unidade_destino_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "solicitacoes_municipio_id_fkey"
            columns: ["municipio_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_posto_origem_id_fkey"
            columns: ["posto_origem_id"]
            isOneToOne: false
            referencedRelation: "postos_saude"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_procedimento_id_fkey"
            columns: ["procedimento_id"]
            isOneToOne: false
            referencedRelation: "procedimentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_regulador_id_fkey"
            columns: ["regulador_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_solicitante_id_fkey"
            columns: ["solicitante_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_unidade_destino_id_fkey"
            columns: ["unidade_destino_id"]
            isOneToOne: false
            referencedRelation: "unidades_saude"
            referencedColumns: ["id"]
          },
        ]
      }
      transferencias: {
        Row: {
          created_at: string | null
          data_transferencia: string | null
          id: string
          motivo: string | null
          municipio_id: string
          observacoes: string | null
          paciente_id: string
          posto_destino_id: string | null
          posto_origem_id: string | null
          solicitante_id: string | null
          status: Database["public"]["Enums"]["status_transferencia"] | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          data_transferencia?: string | null
          id?: string
          motivo?: string | null
          municipio_id: string
          observacoes?: string | null
          paciente_id: string
          posto_destino_id?: string | null
          posto_origem_id?: string | null
          solicitante_id?: string | null
          status?: Database["public"]["Enums"]["status_transferencia"] | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          data_transferencia?: string | null
          id?: string
          motivo?: string | null
          municipio_id?: string
          observacoes?: string | null
          paciente_id?: string
          posto_destino_id?: string | null
          posto_origem_id?: string | null
          solicitante_id?: string | null
          status?: Database["public"]["Enums"]["status_transferencia"] | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transferencias_municipio_id_fkey"
            columns: ["municipio_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transferencias_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transferencias_posto_destino_id_fkey"
            columns: ["posto_destino_id"]
            isOneToOne: false
            referencedRelation: "postos_saude"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transferencias_posto_origem_id_fkey"
            columns: ["posto_origem_id"]
            isOneToOne: false
            referencedRelation: "postos_saude"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transferencias_solicitante_id_fkey"
            columns: ["solicitante_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      triagens: {
        Row: {
          altura: number | null
          atendimento_id: string
          created_at: string | null
          enfermeiro_id: string | null
          frequencia_cardiaca: number | null
          id: string
          municipio_id: string
          observacoes: string | null
          peso: number | null
          pressao_arterial: string | null
          queixa_principal: string | null
          saturacao: number | null
          temperatura: number | null
        }
        Insert: {
          altura?: number | null
          atendimento_id: string
          created_at?: string | null
          enfermeiro_id?: string | null
          frequencia_cardiaca?: number | null
          id?: string
          municipio_id: string
          observacoes?: string | null
          peso?: number | null
          pressao_arterial?: string | null
          queixa_principal?: string | null
          saturacao?: number | null
          temperatura?: number | null
        }
        Update: {
          altura?: number | null
          atendimento_id?: string
          created_at?: string | null
          enfermeiro_id?: string | null
          frequencia_cardiaca?: number | null
          id?: string
          municipio_id?: string
          observacoes?: string | null
          peso?: number | null
          pressao_arterial?: string | null
          queixa_principal?: string | null
          saturacao?: number | null
          temperatura?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "triagens_atendimento_id_fkey"
            columns: ["atendimento_id"]
            isOneToOne: false
            referencedRelation: "atendimentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "triagens_enfermeiro_id_fkey"
            columns: ["enfermeiro_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "triagens_municipio_id_fkey"
            columns: ["municipio_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["id"]
          },
        ]
      }
      unidades_saude: {
        Row: {
          ativo: boolean | null
          cnes: string | null
          created_at: string | null
          id: string
          municipio_id: string
          nome: string
          posto_id: string | null
          tipo: string | null
          updated_at: string | null
        }
        Insert: {
          ativo?: boolean | null
          cnes?: string | null
          created_at?: string | null
          id?: string
          municipio_id: string
          nome: string
          posto_id?: string | null
          tipo?: string | null
          updated_at?: string | null
        }
        Update: {
          ativo?: boolean | null
          cnes?: string | null
          created_at?: string | null
          id?: string
          municipio_id?: string
          nome?: string
          posto_id?: string | null
          tipo?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "unidades_saude_municipio_id_fkey"
            columns: ["municipio_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unidades_saude_posto_id_fkey"
            columns: ["posto_id"]
            isOneToOne: false
            referencedRelation: "postos_saude"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          municipio_id: string | null
          posto_id: string | null
          role: Database["public"]["Enums"]["user_role"]
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          municipio_id?: string | null
          posto_id?: string | null
          role: Database["public"]["Enums"]["user_role"]
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          municipio_id?: string | null
          posto_id?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_municipio_id_fkey"
            columns: ["municipio_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_posto_id_fkey"
            columns: ["posto_id"]
            isOneToOne: false
            referencedRelation: "postos_saude"
            referencedColumns: ["id"]
          },
        ]
      }
      vacinas: {
        Row: {
          created_at: string | null
          estoque: number | null
          estoque_minimo: number | null
          fabricante: string | null
          id: string
          lote: string | null
          municipio_id: string
          nome: string
          updated_at: string | null
          validade: string | null
        }
        Insert: {
          created_at?: string | null
          estoque?: number | null
          estoque_minimo?: number | null
          fabricante?: string | null
          id?: string
          lote?: string | null
          municipio_id: string
          nome: string
          updated_at?: string | null
          validade?: string | null
        }
        Update: {
          created_at?: string | null
          estoque?: number | null
          estoque_minimo?: number | null
          fabricante?: string | null
          id?: string
          lote?: string | null
          municipio_id?: string
          nome?: string
          updated_at?: string | null
          validade?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vacinas_municipio_id_fkey"
            columns: ["municipio_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["id"]
          },
        ]
      }
      veiculos: {
        Row: {
          ativo: boolean | null
          capacidade: number | null
          created_at: string | null
          id: string
          modelo: string | null
          municipio_id: string
          placa: string
          tipo: string | null
        }
        Insert: {
          ativo?: boolean | null
          capacidade?: number | null
          created_at?: string | null
          id?: string
          modelo?: string | null
          municipio_id: string
          placa: string
          tipo?: string | null
        }
        Update: {
          ativo?: boolean | null
          capacidade?: number | null
          created_at?: string | null
          id?: string
          modelo?: string | null
          municipio_id?: string
          placa?: string
          tipo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "veiculos_municipio_id_fkey"
            columns: ["municipio_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["id"]
          },
        ]
      }
      viagem_passageiros: {
        Row: {
          created_at: string | null
          id: string
          paciente_id: string
          solicitacao_id: string | null
          viagem_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          paciente_id: string
          solicitacao_id?: string | null
          viagem_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          paciente_id?: string
          solicitacao_id?: string | null
          viagem_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "viagem_passageiros_paciente_id_fkey"
            columns: ["paciente_id"]
            isOneToOne: false
            referencedRelation: "pacientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagem_passageiros_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagem_passageiros_viagem_id_fkey"
            columns: ["viagem_id"]
            isOneToOne: false
            referencedRelation: "viagens"
            referencedColumns: ["id"]
          },
        ]
      }
      viagens: {
        Row: {
          acompanhante: string | null
          cidade_destino: string | null
          cpf_acompanhante: string | null
          cpf_paciente: string | null
          created_at: string | null
          data_retorno: string | null
          data_saida: string | null
          destino: string
          horario_consulta: string | null
          id: string
          local_embarque: string | null
          motivo: string | null
          motorista_nome: string | null
          municipio_id: string
          nome_paciente: string | null
          observacoes: string | null
          operador_nome: string | null
          sia_cid10: string | null
          sia_cns_acompanhante: string | null
          sia_cns_paciente: string | null
          sia_competencia: string | null
          sia_exportado: boolean | null
          sia_exportado_em: string | null
          sia_procedimento: string | null
          status: Database["public"]["Enums"]["status_viagem"] | null
          telefone_paciente: string | null
          tipo_veiculo: string | null
          updated_at: string | null
          veiculo_id: string | null
        }
        Insert: {
          acompanhante?: string | null
          cidade_destino?: string | null
          cpf_acompanhante?: string | null
          cpf_paciente?: string | null
          created_at?: string | null
          data_retorno?: string | null
          data_saida?: string | null
          destino: string
          horario_consulta?: string | null
          id?: string
          local_embarque?: string | null
          motivo?: string | null
          motorista_nome?: string | null
          municipio_id: string
          nome_paciente?: string | null
          observacoes?: string | null
          operador_nome?: string | null
          sia_cid10?: string | null
          sia_cns_acompanhante?: string | null
          sia_cns_paciente?: string | null
          sia_competencia?: string | null
          sia_exportado?: boolean | null
          sia_exportado_em?: string | null
          sia_procedimento?: string | null
          status?: Database["public"]["Enums"]["status_viagem"] | null
          telefone_paciente?: string | null
          tipo_veiculo?: string | null
          updated_at?: string | null
          veiculo_id?: string | null
        }
        Update: {
          acompanhante?: string | null
          cidade_destino?: string | null
          cpf_acompanhante?: string | null
          cpf_paciente?: string | null
          created_at?: string | null
          data_retorno?: string | null
          data_saida?: string | null
          destino?: string
          horario_consulta?: string | null
          id?: string
          local_embarque?: string | null
          motivo?: string | null
          motorista_nome?: string | null
          municipio_id?: string
          nome_paciente?: string | null
          observacoes?: string | null
          operador_nome?: string | null
          sia_cid10?: string | null
          sia_cns_acompanhante?: string | null
          sia_cns_paciente?: string | null
          sia_competencia?: string | null
          sia_exportado?: boolean | null
          sia_exportado_em?: string | null
          sia_procedimento?: string | null
          status?: Database["public"]["Enums"]["status_viagem"] | null
          telefone_paciente?: string | null
          tipo_veiculo?: string | null
          updated_at?: string | null
          veiculo_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "viagens_municipio_id_fkey"
            columns: ["municipio_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "viagens_veiculo_id_fkey"
            columns: ["veiculo_id"]
            isOneToOne: false
            referencedRelation: "veiculos"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      buscar_pacientes: {
        Args: { termo: string }
        Returns: {
          cns: string
          cpf: string
          id: string
          nome: string
          telefone: string
        }[]
      }
      get_user_municipio_id: { Args: never; Returns: string }
      get_user_posto_id: { Args: never; Returns: string }
      get_user_role: {
        Args: never
        Returns: Database["public"]["Enums"]["user_role"]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["user_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin_municipal: { Args: never; Returns: boolean }
      is_enfermeiro: { Args: never; Returns: boolean }
      is_health_professional: { Args: never; Returns: boolean }
      is_master_user: { Args: never; Returns: boolean }
      is_posto_saude_user: { Args: never; Returns: boolean }
      portal_consulta_paciente: {
        Args: {
          p_cpf: string
          p_data_nascimento: string
          p_municipio_id: string
        }
        Returns: {
          cid10: string
          data_agendamento: string
          data_solicitacao: string
          hipotese_diagnostica: string
          nome_paciente: string
          observacoes: string
          posicao_fila: number
          prioridade: string
          procedimento_codigo: string
          procedimento_descricao: string
          protocolo: string
          status: string
        }[]
      }
      portal_fila_publica: {
        Args: { p_municipio_id: string }
        Returns: {
          cid10: string
          cpf_masked: string
          data_solicitacao: string
          hipotese_diagnostica: string
          observacoes: string
          prioridade: string
          procedimento_codigo: string
          procedimento_descricao: string
          protocolo: string
          status: string
        }[]
      }
      unaccent: { Args: { "": string }; Returns: string }
    }
    Enums: {
      prioridade_tipo: "urgente" | "prioritario" | "eletivo"
      sexo_tipo: "M" | "F" | "I"
      status_solicitacao:
        | "pendente"
        | "em_analise"
        | "aprovada"
        | "negada"
        | "cancelada"
        | "agendada"
        | "realizada"
      status_transferencia:
        | "pendente"
        | "aprovada"
        | "em_transporte"
        | "concluida"
        | "cancelada"
      status_viagem: "programada" | "em_andamento" | "concluida" | "cancelada"
      tipo_movimento: "entrada" | "saida" | "ajuste"
      user_role:
        | "master_saas"
        | "admin_municipal"
        | "operacional"
        | "posto_saude"
        | "unidade"
        | "enfermeiro"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      prioridade_tipo: ["urgente", "prioritario", "eletivo"],
      sexo_tipo: ["M", "F", "I"],
      status_solicitacao: [
        "pendente",
        "em_analise",
        "aprovada",
        "negada",
        "cancelada",
        "agendada",
        "realizada",
      ],
      status_transferencia: [
        "pendente",
        "aprovada",
        "em_transporte",
        "concluida",
        "cancelada",
      ],
      status_viagem: ["programada", "em_andamento", "concluida", "cancelada"],
      tipo_movimento: ["entrada", "saida", "ajuste"],
      user_role: [
        "master_saas",
        "admin_municipal",
        "operacional",
        "posto_saude",
        "unidade",
        "enfermeiro",
      ],
    },
  },
} as const
