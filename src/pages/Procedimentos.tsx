import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { Stethoscope, Plus, Search, MoreVertical, Edit, Trash2, RefreshCw, Download, Globe, Loader2 } from 'lucide-react';

interface Procedimento {
  id: string; codigo: string; descricao: string;
  grupo: string | null; subgrupo: string | null; complexidade: string | null; ativo: boolean | null;
}

interface SigtapResult {
  CO_PROCEDIMENTO: string;
  NO_PROCEDIMENTO: string;
  DS_COMPLEXIDADE?: string;
  NO_GRUPO?: string;
}

const COMPLEXIDADES = ['Atenção Básica', 'Média Complexidade', 'Alta Complexidade'];

// Procedimentos SIGTAP: Especialidades Médicas + Exames de Imagem
const SIGTAP_COMUNS: SigtapResult[] = [
  // ─── CONSULTAS / ESPECIALIDADES MÉDICAS ───
  { CO_PROCEDIMENTO: '0301010064', NO_PROCEDIMENTO: 'CONSULTA MÉDICA EM ATENÇÃO ESPECIALIZADA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Consultas Médicas' },
  { CO_PROCEDIMENTO: '0301010072', NO_PROCEDIMENTO: 'CONSULTA DE PROFISSIONAIS DE NÍVEL SUPERIOR (EXCETO MÉDICO)', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Consultas Médicas' },
  { CO_PROCEDIMENTO: '0101010010', NO_PROCEDIMENTO: 'CONSULTA MÉDICA EM ATENÇÃO BÁSICA', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Consultas Médicas' },
  { CO_PROCEDIMENTO: '0301010110', NO_PROCEDIMENTO: 'CONSULTA/ATENDIMENTO DOMICILIAR', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Consultas Médicas' },
  // Cardiologia
  { CO_PROCEDIMENTO: '0301010188', NO_PROCEDIMENTO: 'CONSULTA EM CARDIOLOGIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Ortopedia
  { CO_PROCEDIMENTO: '0301010196', NO_PROCEDIMENTO: 'CONSULTA EM ORTOPEDIA/TRAUMATOLOGIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Oftalmologia
  { CO_PROCEDIMENTO: '0301010200', NO_PROCEDIMENTO: 'CONSULTA EM OFTALMOLOGIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Dermatologia
  { CO_PROCEDIMENTO: '0301010218', NO_PROCEDIMENTO: 'CONSULTA EM DERMATOLOGIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Neurologia
  { CO_PROCEDIMENTO: '0301010226', NO_PROCEDIMENTO: 'CONSULTA EM NEUROLOGIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Ginecologia/Obstetrícia
  { CO_PROCEDIMENTO: '0301010234', NO_PROCEDIMENTO: 'CONSULTA EM GINECOLOGIA/OBSTETRÍCIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Urologia
  { CO_PROCEDIMENTO: '0301010242', NO_PROCEDIMENTO: 'CONSULTA EM UROLOGIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Otorrinolaringologia
  { CO_PROCEDIMENTO: '0301010250', NO_PROCEDIMENTO: 'CONSULTA EM OTORRINOLARINGOLOGIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Endocrinologia
  { CO_PROCEDIMENTO: '0301010269', NO_PROCEDIMENTO: 'CONSULTA EM ENDOCRINOLOGIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Gastroenterologia
  { CO_PROCEDIMENTO: '0301010277', NO_PROCEDIMENTO: 'CONSULTA EM GASTROENTEROLOGIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Pneumologia
  { CO_PROCEDIMENTO: '0301010285', NO_PROCEDIMENTO: 'CONSULTA EM PNEUMOLOGIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Reumatologia
  { CO_PROCEDIMENTO: '0301010293', NO_PROCEDIMENTO: 'CONSULTA EM REUMATOLOGIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Nefrologia
  { CO_PROCEDIMENTO: '0301010307', NO_PROCEDIMENTO: 'CONSULTA EM NEFROLOGIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Psiquiatria
  { CO_PROCEDIMENTO: '0301010315', NO_PROCEDIMENTO: 'CONSULTA EM PSIQUIATRIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Oncologia
  { CO_PROCEDIMENTO: '0301010323', NO_PROCEDIMENTO: 'CONSULTA EM ONCOLOGIA CLÍNICA', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Hematologia
  { CO_PROCEDIMENTO: '0301010331', NO_PROCEDIMENTO: 'CONSULTA EM HEMATOLOGIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Infectologia
  { CO_PROCEDIMENTO: '0301010340', NO_PROCEDIMENTO: 'CONSULTA EM INFECTOLOGIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Geriatria
  { CO_PROCEDIMENTO: '0301010358', NO_PROCEDIMENTO: 'CONSULTA EM GERIATRIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Pediatria
  { CO_PROCEDIMENTO: '0301010366', NO_PROCEDIMENTO: 'CONSULTA EM PEDIATRIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Cirurgia Geral
  { CO_PROCEDIMENTO: '0301010374', NO_PROCEDIMENTO: 'CONSULTA EM CIRURGIA GERAL', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Cirurgia Vascular
  { CO_PROCEDIMENTO: '0301010382', NO_PROCEDIMENTO: 'CONSULTA EM CIRURGIA VASCULAR/ANGIOLOGIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Neurocirurgia
  { CO_PROCEDIMENTO: '0301010390', NO_PROCEDIMENTO: 'CONSULTA EM NEUROCIRURGIA', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Cirurgia Plástica
  { CO_PROCEDIMENTO: '0301010404', NO_PROCEDIMENTO: 'CONSULTA EM CIRURGIA PLÁSTICA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Proctologia
  { CO_PROCEDIMENTO: '0301010412', NO_PROCEDIMENTO: 'CONSULTA EM PROCTOLOGIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Mastologia
  { CO_PROCEDIMENTO: '0301010420', NO_PROCEDIMENTO: 'CONSULTA EM MASTOLOGIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Alergologia/Imunologia
  { CO_PROCEDIMENTO: '0301010439', NO_PROCEDIMENTO: 'CONSULTA EM ALERGOLOGIA/IMUNOLOGIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Medicina do Trabalho
  { CO_PROCEDIMENTO: '0301010447', NO_PROCEDIMENTO: 'CONSULTA EM MEDICINA DO TRABALHO', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Fisioterapia
  { CO_PROCEDIMENTO: '0301010455', NO_PROCEDIMENTO: 'CONSULTA EM FISIATRIA/REABILITAÇÃO', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Psicologia
  { CO_PROCEDIMENTO: '0301080232', NO_PROCEDIMENTO: 'CONSULTA/ATENDIMENTO EM PSICOLOGIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Fonoaudiologia
  { CO_PROCEDIMENTO: '0301080089', NO_PROCEDIMENTO: 'CONSULTA/ATENDIMENTO EM FONOAUDIOLOGIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },
  // Nutrição
  { CO_PROCEDIMENTO: '0301080097', NO_PROCEDIMENTO: 'CONSULTA/ATENDIMENTO EM NUTRIÇÃO', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Especialidades Médicas' },

  // ─── EXAMES LABORATORIAIS COMUNS ───
  { CO_PROCEDIMENTO: '0202010376', NO_PROCEDIMENTO: 'HEMOGRAMA COMPLETO', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames Laboratoriais' },
  { CO_PROCEDIMENTO: '0202010317', NO_PROCEDIMENTO: 'DOSAGEM DE GLICOSE', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames Laboratoriais' },
  { CO_PROCEDIMENTO: '0202010325', NO_PROCEDIMENTO: 'DOSAGEM DE COLESTEROL TOTAL', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames Laboratoriais' },
  { CO_PROCEDIMENTO: '0202010333', NO_PROCEDIMENTO: 'DOSAGEM DE TRIGLICERÍDEOS', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames Laboratoriais' },
  { CO_PROCEDIMENTO: '0202010341', NO_PROCEDIMENTO: 'DOSAGEM DE CREATININA', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames Laboratoriais' },
  { CO_PROCEDIMENTO: '0202010279', NO_PROCEDIMENTO: 'DOSAGEM DE UREIA', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames Laboratoriais' },
  { CO_PROCEDIMENTO: '0202010503', NO_PROCEDIMENTO: 'DOSAGEM DE ÁCIDO ÚRICO', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames Laboratoriais' },
  { CO_PROCEDIMENTO: '0202010210', NO_PROCEDIMENTO: 'DOSAGEM DE HEMOGLOBINA GLICADA (HbA1c)', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames Laboratoriais' },
  { CO_PROCEDIMENTO: '0202050017', NO_PROCEDIMENTO: 'EXAME QUALITATIVO DE URINA (EAS)', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames Laboratoriais' },
  { CO_PROCEDIMENTO: '0202080080', NO_PROCEDIMENTO: 'TSH - HORMÔNIO TIREOESTIMULANTE', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames Laboratoriais' },
  { CO_PROCEDIMENTO: '0202080072', NO_PROCEDIMENTO: 'T4 LIVRE', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames Laboratoriais' },
  { CO_PROCEDIMENTO: '0202100064', NO_PROCEDIMENTO: 'PSA (ANTÍGENO PROSTÁTICO ESPECÍFICO)', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames Laboratoriais' },

  // ─── DIAGNÓSTICO POR RADIOLOGIA (RAIO-X) ───
  { CO_PROCEDIMENTO: '0204010034', NO_PROCEDIMENTO: 'RADIOGRAFIA DE TÓRAX (PA E PERFIL)', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames de Imagem - Raio-X' },
  { CO_PROCEDIMENTO: '0204010042', NO_PROCEDIMENTO: 'RADIOGRAFIA DE COLUNA CERVICAL', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames de Imagem - Raio-X' },
  { CO_PROCEDIMENTO: '0204010050', NO_PROCEDIMENTO: 'RADIOGRAFIA DE COLUNA DORSAL/TORÁCICA', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames de Imagem - Raio-X' },
  { CO_PROCEDIMENTO: '0204010069', NO_PROCEDIMENTO: 'RADIOGRAFIA DE COLUNA LOMBO-SACRA', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames de Imagem - Raio-X' },
  { CO_PROCEDIMENTO: '0204010077', NO_PROCEDIMENTO: 'RADIOGRAFIA DE BACIA/PELVE', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames de Imagem - Raio-X' },
  { CO_PROCEDIMENTO: '0204010085', NO_PROCEDIMENTO: 'RADIOGRAFIA DE CRÂNIO (PA E PERFIL)', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames de Imagem - Raio-X' },
  { CO_PROCEDIMENTO: '0204010093', NO_PROCEDIMENTO: 'RADIOGRAFIA DE SEIOS DA FACE', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames de Imagem - Raio-X' },
  { CO_PROCEDIMENTO: '0204010107', NO_PROCEDIMENTO: 'RADIOGRAFIA DE OMBRO', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames de Imagem - Raio-X' },
  { CO_PROCEDIMENTO: '0204010115', NO_PROCEDIMENTO: 'RADIOGRAFIA DE COTOVELO', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames de Imagem - Raio-X' },
  { CO_PROCEDIMENTO: '0204010123', NO_PROCEDIMENTO: 'RADIOGRAFIA DE PUNHO', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames de Imagem - Raio-X' },
  { CO_PROCEDIMENTO: '0204010131', NO_PROCEDIMENTO: 'RADIOGRAFIA DE MÃO', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames de Imagem - Raio-X' },
  { CO_PROCEDIMENTO: '0204010140', NO_PROCEDIMENTO: 'RADIOGRAFIA DE JOELHO (AP E PERFIL)', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames de Imagem - Raio-X' },
  { CO_PROCEDIMENTO: '0204010158', NO_PROCEDIMENTO: 'RADIOGRAFIA DE TORNOZELO', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames de Imagem - Raio-X' },
  { CO_PROCEDIMENTO: '0204010166', NO_PROCEDIMENTO: 'RADIOGRAFIA DE PÉ', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames de Imagem - Raio-X' },
  { CO_PROCEDIMENTO: '0204010174', NO_PROCEDIMENTO: 'RADIOGRAFIA DE QUADRIL', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames de Imagem - Raio-X' },
  { CO_PROCEDIMENTO: '0204010182', NO_PROCEDIMENTO: 'RADIOGRAFIA DE ABDOME (SIMPLES)', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames de Imagem - Raio-X' },
  { CO_PROCEDIMENTO: '0204010190', NO_PROCEDIMENTO: 'RADIOGRAFIA PANORÂMICA DE MANDÍBULA', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames de Imagem - Raio-X' },

  // ─── DIAGNÓSTICO POR ULTRASSONOGRAFIA ───
  { CO_PROCEDIMENTO: '0204030188', NO_PROCEDIMENTO: 'ULTRASSONOGRAFIA DE ABDOME TOTAL', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames de Imagem - Ultrassonografia' },
  { CO_PROCEDIMENTO: '0204030196', NO_PROCEDIMENTO: 'ULTRASSONOGRAFIA DE MAMA BILATERAL', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames de Imagem - Ultrassonografia' },
  { CO_PROCEDIMENTO: '0204030030', NO_PROCEDIMENTO: 'ULTRASSONOGRAFIA OBSTÉTRICA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames de Imagem - Ultrassonografia' },
  { CO_PROCEDIMENTO: '0204030048', NO_PROCEDIMENTO: 'ULTRASSONOGRAFIA OBSTÉTRICA COM DOPPLER', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames de Imagem - Ultrassonografia' },
  { CO_PROCEDIMENTO: '0204030056', NO_PROCEDIMENTO: 'ULTRASSONOGRAFIA TRANSVAGINAL', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames de Imagem - Ultrassonografia' },
  { CO_PROCEDIMENTO: '0204030200', NO_PROCEDIMENTO: 'ULTRASSONOGRAFIA DE TIREOIDE', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames de Imagem - Ultrassonografia' },
  { CO_PROCEDIMENTO: '0204030218', NO_PROCEDIMENTO: 'ULTRASSONOGRAFIA DE ABDOME SUPERIOR', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames de Imagem - Ultrassonografia' },
  { CO_PROCEDIMENTO: '0204030226', NO_PROCEDIMENTO: 'ULTRASSONOGRAFIA DE APARELHO URINÁRIO', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames de Imagem - Ultrassonografia' },
  { CO_PROCEDIMENTO: '0204030234', NO_PROCEDIMENTO: 'ULTRASSONOGRAFIA DE PRÓSTATA (VIA ABDOMINAL)', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames de Imagem - Ultrassonografia' },
  { CO_PROCEDIMENTO: '0204030242', NO_PROCEDIMENTO: 'ULTRASSONOGRAFIA DE PRÓSTATA (VIA TRANSRETAL)', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames de Imagem - Ultrassonografia' },
  { CO_PROCEDIMENTO: '0204030250', NO_PROCEDIMENTO: 'ULTRASSONOGRAFIA DE BOLSA ESCROTAL', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames de Imagem - Ultrassonografia' },
  { CO_PROCEDIMENTO: '0204030269', NO_PROCEDIMENTO: 'ULTRASSONOGRAFIA DE PARTES MOLES', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames de Imagem - Ultrassonografia' },
  { CO_PROCEDIMENTO: '0204030277', NO_PROCEDIMENTO: 'ULTRASSONOGRAFIA DE ARTICULAÇÃO', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames de Imagem - Ultrassonografia' },
  { CO_PROCEDIMENTO: '0204030285', NO_PROCEDIMENTO: 'ULTRASSONOGRAFIA DOPPLER COLORIDO DE VASOS CERVICAIS', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames de Imagem - Ultrassonografia' },
  { CO_PROCEDIMENTO: '0204030293', NO_PROCEDIMENTO: 'ULTRASSONOGRAFIA DOPPLER DE MEMBROS INFERIORES (VENOSO)', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames de Imagem - Ultrassonografia' },
  { CO_PROCEDIMENTO: '0204030307', NO_PROCEDIMENTO: 'ULTRASSONOGRAFIA DOPPLER DE MEMBROS INFERIORES (ARTERIAL)', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames de Imagem - Ultrassonografia' },
  { CO_PROCEDIMENTO: '0204030315', NO_PROCEDIMENTO: 'ULTRASSONOGRAFIA DOPPLER DE MEMBROS SUPERIORES', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames de Imagem - Ultrassonografia' },
  { CO_PROCEDIMENTO: '0204030323', NO_PROCEDIMENTO: 'ECODOPPLER DE AORTA E ILÍACAS', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames de Imagem - Ultrassonografia' },
  { CO_PROCEDIMENTO: '0204030170', NO_PROCEDIMENTO: 'ULTRASSONOGRAFIA TRANSFONTANELA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames de Imagem - Ultrassonografia' },

  // ─── DIAGNÓSTICO POR TOMOGRAFIA COMPUTADORIZADA ───
  { CO_PROCEDIMENTO: '0205010016', NO_PROCEDIMENTO: 'TOMOGRAFIA COMPUTADORIZADA DE CRÂNIO/ENCÉFALO', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames de Imagem - Tomografia' },
  { CO_PROCEDIMENTO: '0205010024', NO_PROCEDIMENTO: 'TOMOGRAFIA COMPUTADORIZADA DE TÓRAX', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames de Imagem - Tomografia' },
  { CO_PROCEDIMENTO: '0205010032', NO_PROCEDIMENTO: 'TOMOGRAFIA COMPUTADORIZADA DE ABDOME', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames de Imagem - Tomografia' },
  { CO_PROCEDIMENTO: '0205010040', NO_PROCEDIMENTO: 'TOMOGRAFIA COMPUTADORIZADA DE PELVE/BACIA', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames de Imagem - Tomografia' },
  { CO_PROCEDIMENTO: '0205010059', NO_PROCEDIMENTO: 'TOMOGRAFIA COMPUTADORIZADA DE COLUNA CERVICAL', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames de Imagem - Tomografia' },
  { CO_PROCEDIMENTO: '0205010067', NO_PROCEDIMENTO: 'TOMOGRAFIA COMPUTADORIZADA DE COLUNA TORÁCICA', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames de Imagem - Tomografia' },
  { CO_PROCEDIMENTO: '0205010075', NO_PROCEDIMENTO: 'TOMOGRAFIA COMPUTADORIZADA DE COLUNA LOMBO-SACRA', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames de Imagem - Tomografia' },
  { CO_PROCEDIMENTO: '0205010083', NO_PROCEDIMENTO: 'TOMOGRAFIA COMPUTADORIZADA DE FACE/SEIOS DA FACE', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames de Imagem - Tomografia' },
  { CO_PROCEDIMENTO: '0205010091', NO_PROCEDIMENTO: 'TOMOGRAFIA COMPUTADORIZADA DE PESCOÇO', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames de Imagem - Tomografia' },
  { CO_PROCEDIMENTO: '0205010105', NO_PROCEDIMENTO: 'TOMOGRAFIA COMPUTADORIZADA DE ARTICULAÇÕES', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames de Imagem - Tomografia' },
  { CO_PROCEDIMENTO: '0205010113', NO_PROCEDIMENTO: 'ANGIOTOMOGRAFIA DE TÓRAX (ANGIO-TC)', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames de Imagem - Tomografia' },
  { CO_PROCEDIMENTO: '0205010121', NO_PROCEDIMENTO: 'ANGIOTOMOGRAFIA DE ABDOME', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames de Imagem - Tomografia' },
  { CO_PROCEDIMENTO: '0205010130', NO_PROCEDIMENTO: 'ANGIOTOMOGRAFIA DE CRÂNIO/ENCÉFALO', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames de Imagem - Tomografia' },

  // ─── DIAGNÓSTICO POR RESSONÂNCIA MAGNÉTICA ───
  { CO_PROCEDIMENTO: '0206010079', NO_PROCEDIMENTO: 'RESSONÂNCIA MAGNÉTICA DE CRÂNIO/ENCÉFALO', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames de Imagem - Ressonância Magnética' },
  { CO_PROCEDIMENTO: '0206010087', NO_PROCEDIMENTO: 'RESSONÂNCIA MAGNÉTICA DE COLUNA CERVICAL', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames de Imagem - Ressonância Magnética' },
  { CO_PROCEDIMENTO: '0206010095', NO_PROCEDIMENTO: 'RESSONÂNCIA MAGNÉTICA DE COLUNA TORÁCICA', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames de Imagem - Ressonância Magnética' },
  { CO_PROCEDIMENTO: '0206010109', NO_PROCEDIMENTO: 'RESSONÂNCIA MAGNÉTICA DE COLUNA LOMBO-SACRA', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames de Imagem - Ressonância Magnética' },
  { CO_PROCEDIMENTO: '0206010117', NO_PROCEDIMENTO: 'RESSONÂNCIA MAGNÉTICA DE ABDOME SUPERIOR', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames de Imagem - Ressonância Magnética' },
  { CO_PROCEDIMENTO: '0206010125', NO_PROCEDIMENTO: 'RESSONÂNCIA MAGNÉTICA DE PELVE/BACIA', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames de Imagem - Ressonância Magnética' },
  { CO_PROCEDIMENTO: '0206010133', NO_PROCEDIMENTO: 'RESSONÂNCIA MAGNÉTICA DE JOELHO', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames de Imagem - Ressonância Magnética' },
  { CO_PROCEDIMENTO: '0206010141', NO_PROCEDIMENTO: 'RESSONÂNCIA MAGNÉTICA DE OMBRO', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames de Imagem - Ressonância Magnética' },
  { CO_PROCEDIMENTO: '0206010150', NO_PROCEDIMENTO: 'RESSONÂNCIA MAGNÉTICA DE QUADRIL', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames de Imagem - Ressonância Magnética' },
  { CO_PROCEDIMENTO: '0206010168', NO_PROCEDIMENTO: 'RESSONÂNCIA MAGNÉTICA DE TORNOZELO/PÉ', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames de Imagem - Ressonância Magnética' },
  { CO_PROCEDIMENTO: '0206010176', NO_PROCEDIMENTO: 'RESSONÂNCIA MAGNÉTICA DE PUNHO/MÃO', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames de Imagem - Ressonância Magnética' },
  { CO_PROCEDIMENTO: '0206010184', NO_PROCEDIMENTO: 'RESSONÂNCIA MAGNÉTICA DE COTOVELO', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames de Imagem - Ressonância Magnética' },
  { CO_PROCEDIMENTO: '0206010192', NO_PROCEDIMENTO: 'RESSONÂNCIA MAGNÉTICA CARDÍACA', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames de Imagem - Ressonância Magnética' },
  { CO_PROCEDIMENTO: '0206010206', NO_PROCEDIMENTO: 'RESSONÂNCIA MAGNÉTICA DE TÓRAX', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames de Imagem - Ressonância Magnética' },
  { CO_PROCEDIMENTO: '0206010214', NO_PROCEDIMENTO: 'ANGIORESSONÂNCIA MAGNÉTICA CEREBRAL', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames de Imagem - Ressonância Magnética' },

  // ─── MAMOGRAFIA ───
  { CO_PROCEDIMENTO: '0204030013', NO_PROCEDIMENTO: 'MAMOGRAFIA BILATERAL PARA RASTREAMENTO', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames de Imagem - Mamografia' },
  { CO_PROCEDIMENTO: '0204030021', NO_PROCEDIMENTO: 'MAMOGRAFIA BILATERAL DIAGNÓSTICA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames de Imagem - Mamografia' },

  // ─── DENSITOMETRIA ÓSSEA ───
  { CO_PROCEDIMENTO: '0208010001', NO_PROCEDIMENTO: 'DENSITOMETRIA ÓSSEA - COLUNA E FÊMUR', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames de Imagem - Densitometria' },

  // ─── DIAGNÓSTICO EM CARDIOLOGIA ───
  { CO_PROCEDIMENTO: '0203010043', NO_PROCEDIMENTO: 'ELETROCARDIOGRAMA', DS_COMPLEXIDADE: 'Atenção Básica', NO_GRUPO: 'Exames Cardiológicos' },
  { CO_PROCEDIMENTO: '0203020056', NO_PROCEDIMENTO: 'ECOCARDIOGRAMA TRANSTORÁCICO', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames Cardiológicos' },
  { CO_PROCEDIMENTO: '0203020064', NO_PROCEDIMENTO: 'ECOCARDIOGRAMA COM ESTRESSE FARMACOLÓGICO', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames Cardiológicos' },
  { CO_PROCEDIMENTO: '0203010051', NO_PROCEDIMENTO: 'TESTE ERGOMÉTRICO (TESTE DE ESFORÇO)', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames Cardiológicos' },
  { CO_PROCEDIMENTO: '0203010060', NO_PROCEDIMENTO: 'HOLTER 24 HORAS', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames Cardiológicos' },
  { CO_PROCEDIMENTO: '0203010078', NO_PROCEDIMENTO: 'MAPA (MONITORIZAÇÃO AMBULATORIAL DA PRESSÃO ARTERIAL)', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames Cardiológicos' },

  // ─── ENDOSCOPIA / PROCEDIMENTOS DIAGNÓSTICOS ───
  { CO_PROCEDIMENTO: '0303010010', NO_PROCEDIMENTO: 'ENDOSCOPIA DIGESTIVA ALTA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Procedimentos Diagnósticos' },
  { CO_PROCEDIMENTO: '0303060010', NO_PROCEDIMENTO: 'COLONOSCOPIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Procedimentos Diagnósticos' },
  { CO_PROCEDIMENTO: '0303060029', NO_PROCEDIMENTO: 'RETOSSIGMOIDOSCOPIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Procedimentos Diagnósticos' },

  // ─── NEUROLOGIA / DIAGNÓSTICO ───
  { CO_PROCEDIMENTO: '0203040068', NO_PROCEDIMENTO: 'ELETROENCEFALOGRAMA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames Neurológicos' },
  { CO_PROCEDIMENTO: '0203040076', NO_PROCEDIMENTO: 'ELETRONEUROMIOGRAFIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames Neurológicos' },

  // ─── OFTALMOLOGIA ───
  { CO_PROCEDIMENTO: '0211060011', NO_PROCEDIMENTO: 'FUNDOSCOPIA / MAPEAMENTO DE RETINA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames Oftalmológicos' },
  { CO_PROCEDIMENTO: '0211060020', NO_PROCEDIMENTO: 'TONOMETRIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames Oftalmológicos' },
  { CO_PROCEDIMENTO: '0211060038', NO_PROCEDIMENTO: 'CAMPIMETRIA COMPUTADORIZADA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Exames Oftalmológicos' },
  { CO_PROCEDIMENTO: '0211060046', NO_PROCEDIMENTO: 'TOMOGRAFIA DE COERÊNCIA ÓPTICA (OCT)', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Exames Oftalmológicos' },

  // ─── CIRURGIAS COMUNS ───
  { CO_PROCEDIMENTO: '0401010010', NO_PROCEDIMENTO: 'CIRURGIA DE CATARATA (FACECTOMIA)', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Cirurgias' },
  { CO_PROCEDIMENTO: '0407010001', NO_PROCEDIMENTO: 'APENDICECTOMIA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Cirurgias' },
  { CO_PROCEDIMENTO: '0407030014', NO_PROCEDIMENTO: 'COLECISTECTOMIA VIDEOLAPAROSCÓPICA', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Cirurgias' },
  { CO_PROCEDIMENTO: '0408060042', NO_PROCEDIMENTO: 'HERNIORRAFIA INGUINAL', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Cirurgias' },
  { CO_PROCEDIMENTO: '0408060050', NO_PROCEDIMENTO: 'HERNIORRAFIA UMBILICAL', DS_COMPLEXIDADE: 'Média Complexidade', NO_GRUPO: 'Cirurgias' },
  { CO_PROCEDIMENTO: '0409060100', NO_PROCEDIMENTO: 'ARTROSCOPIA DE JOELHO', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Cirurgias' },
  { CO_PROCEDIMENTO: '0409060119', NO_PROCEDIMENTO: 'ARTROPLASTIA DE QUADRIL', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Cirurgias' },
  { CO_PROCEDIMENTO: '0409060127', NO_PROCEDIMENTO: 'ARTROPLASTIA DE JOELHO', DS_COMPLEXIDADE: 'Alta Complexidade', NO_GRUPO: 'Cirurgias' },
];

export default function Procedimentos() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [items, setItems] = useState<Procedimento[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sigtapSearch, setSigtapSearch] = useState('');
  // A lista local é apenas referência histórica; nunca tratá-la como catálogo oficial.
  const [sigtapResults, setSigtapResults] = useState<SigtapResult[]>([]);
  const [loadingSigtap, setLoadingSigtap] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editando, setEditando] = useState<Procedimento | null>(null);
  const [importing, setImporting] = useState<string | null>(null);
  const [form, setForm] = useState({ codigo: '', descricao: '', grupo: '', subgrupo: '', complexidade: '' });

  const fetch = async () => {
    setLoading(true);
    try {
      const all: Procedimento[] = [];
      const size = 500;
      for (let offset = 0; ; offset += size) {
        const { data, error } = await supabase.from('procedimentos')
          .select('id, codigo, descricao, grupo, subgrupo, complexidade, ativo')
          .order('codigo').range(offset, offset + size - 1);
        if (error) throw error;
        all.push(...((data ?? []) as Procedimento[]));
        if (!data || data.length < size) break;
      }
      setItems(all);
    } catch (error) {
      toast({ title: 'Erro ao carregar catálogo', description: error instanceof Error ? error.message : 'Falha na consulta', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetch(); }, []);

  const filtered = items.filter(i =>
    i.codigo.includes(search) || i.descricao.toLowerCase().includes(search.toLowerCase()) || (i.grupo ?? '').toLowerCase().includes(search.toLowerCase())
  );

  const sigtapFiltered = sigtapResults.filter(r =>
    r.CO_PROCEDIMENTO.includes(sigtapSearch) ||
    r.NO_PROCEDIMENTO.toLowerCase().includes(sigtapSearch.toLowerCase())
  );

  const buscarSigtap = async () => {
    const term = sigtapSearch.trim();
    if (term.length < 2) {
      setSigtapResults([]);
      toast({ title: 'Informe pelo menos 2 caracteres para buscar no SIGTAP' });
      return;
    }
    setLoadingSigtap(true);
    setSigtapResults([]);
    try {
      const url = `https://apidados.saude.gov.br/sigtap/procedimentos?filter[nomeProcedimento]=${encodeURIComponent(term)}&page[limit]=30`;
      const res = await window.fetch(url, { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error(`Serviço SIGTAP indisponível (HTTP ${res.status})`);
      const json = await res.json();
      const data = json.data || json.results || json;
      if (!Array.isArray(data)) throw new Error('Resposta SIGTAP em formato inesperado');
      const validos = data.filter((p: any) =>
        /^\\d{10}$/.test(String(p.CO_PROCEDIMENTO ?? '')) &&
        typeof p.NO_PROCEDIMENTO === 'string' && p.NO_PROCEDIMENTO.trim()
      );
      setSigtapResults(validos);
      if (validos.length === 0) toast({ title: 'Nenhum procedimento confirmado pela consulta SIGTAP' });
    } catch (error) {
      toast({ title: 'Não foi possível consultar o SIGTAP', description: error instanceof Error ? error.message : 'Verifique a conexão', variant: 'destructive' });
    } finally {
      setLoadingSigtap(false);
    }
  };

  const importarTodos = async () => {
    const codigos = sigtapFiltered.map(p => p.CO_PROCEDIMENTO);
    if (!codigos.length) return;
    const { data: existentes, error: lookupError } = await supabase.from('procedimentos').select('codigo').in('codigo', codigos);
    if (lookupError) { toast({ title: 'Erro ao verificar procedimentos existentes', variant: 'destructive' }); return; }
    const codigosExistentes = new Set((existentes ?? []).map(p => p.codigo));
    const naoImportados = sigtapFiltered.filter(p => !codigosExistentes.has(p.CO_PROCEDIMENTO));
    if (naoImportados.length === 0) {
      toast({ title: 'Todos já importados', description: 'Todos os procedimentos listados já estão cadastrados.' });
      return;
    }
    setImporting('__all__');
    const payload = naoImportados.map(proc => ({
      codigo: proc.CO_PROCEDIMENTO,
      descricao: proc.NO_PROCEDIMENTO,
      grupo: proc.NO_GRUPO || null,
      subgrupo: null,
      complexidade: proc.DS_COMPLEXIDADE || null,
      municipio_id: profile?.municipio_id,
    }));
    const { error } = await supabase.from('procedimentos').insert(payload);
    if (error) toast({ title: 'Erro ao importar', description: error.message, variant: 'destructive' });
    else { toast({ title: `${naoImportados.length} procedimentos importados!` }); fetch(); }
    setImporting(null);
  };

  const importarSigtap = async (proc: SigtapResult) => {
    setImporting(proc.CO_PROCEDIMENTO);
    const { data: existente, error: lookupError } = await supabase.from('procedimentos')
      .select('id').eq('codigo', proc.CO_PROCEDIMENTO).maybeSingle();
    if (lookupError) {
      toast({ title: 'Erro ao verificar código existente', description: lookupError.message, variant: 'destructive' });
      setImporting(null);
      return;
    }
    if (existente) {
      toast({ title: 'Procedimento já cadastrado', description: `Código ${proc.CO_PROCEDIMENTO} já existe.` });
      setImporting(null);
      return;
    }
    const payload = {
      codigo: proc.CO_PROCEDIMENTO,
      descricao: proc.NO_PROCEDIMENTO,
      grupo: proc.NO_GRUPO || null,
      subgrupo: null,
      complexidade: proc.DS_COMPLEXIDADE || null,
      municipio_id: profile?.municipio_id,
    };
    const { error } = await supabase.from('procedimentos').insert(payload);
    if (error) toast({ title: 'Erro ao importar', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Procedimento importado!' }); fetch(); }
    setImporting(null);
  };

  const abrir = (item?: Procedimento) => {
    setEditando(item ?? null);
    setForm(item ? { codigo: item.codigo, descricao: item.descricao, grupo: item.grupo ?? '', subgrupo: item.subgrupo ?? '', complexidade: item.complexidade ?? '' } : { codigo: '', descricao: '', grupo: '', subgrupo: '', complexidade: '' });
    setDialog(true);
  };

  const salvar = async () => {
    if (!/^\\d{10}$/.test(form.codigo.trim()) || !form.descricao.trim()) { toast({ title: 'Informe um código SIGTAP de 10 dígitos e uma descrição', variant: 'destructive' }); return; }
    setSaving(true);
    const payload = { codigo: form.codigo.trim(), descricao: form.descricao.trim(), grupo: form.grupo || null, subgrupo: form.subgrupo || null, complexidade: form.complexidade || null, municipio_id: profile?.municipio_id };
    const { error } = editando
      ? await supabase.from('procedimentos').update(payload).eq('id', editando.id)
      : await supabase.from('procedimentos').insert(payload);
    if (error) { toast({ title: 'Erro ao salvar', description: error.message, variant: 'destructive' }); }
    else { toast({ title: editando ? 'Procedimento atualizado!' : 'Procedimento criado!' }); setDialog(false); fetch(); }
    setSaving(false);
  };

  const excluir = async (id: string) => {
    // Preservar a chave referenciada por solicitações e histórico de importação.
    const { error } = await supabase.from('procedimentos').update({ ativo: false }).eq('id', id);
    if (error) toast({ title: 'Erro ao desativar', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Procedimento desativado, sem excluir o histórico' }); fetch(); }
  };

  const complexBadge = (c: string | null) => {
    if (c?.includes('Alta')) return 'bg-red-100 text-red-700';
    if (c?.includes('Média')) return 'bg-yellow-100 text-yellow-700';
    return 'bg-green-100 text-green-700';
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2"><Stethoscope className="w-6 h-6 text-primary" />Procedimentos</h1>
          <p className="text-muted-foreground mt-1">Tabela de procedimentos (SIGTAP) · {items.length} cadastrados</p>
        </div>
        <Button onClick={() => abrir()} className="gap-2"><Plus className="w-4 h-4" />Novo Manual</Button>
      </div>

      <Tabs defaultValue="cadastrados">
        <TabsList>
          <TabsTrigger value="cadastrados">Procedimentos Cadastrados</TabsTrigger>
          <TabsTrigger value="sigtap" className="flex items-center gap-1.5"><Globe className="w-3.5 h-3.5" />Importar do SIGTAP</TabsTrigger>
        </TabsList>

        <TabsContent value="cadastrados" className="mt-4">
          <Card className="shadow-card border-border">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3 flex-wrap">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input placeholder="Buscar por código ou descrição..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
                </div>
                <Button variant="outline" size="sm" onClick={fetch} className="gap-1.5"><RefreshCw className="w-3.5 h-3.5" />Atualizar</Button>
                <Badge variant="outline">{filtered.length} procedimentos</Badge>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader><TableRow className="bg-muted/40">
                  <TableHead>Código</TableHead><TableHead>Descrição</TableHead><TableHead>Grupo</TableHead><TableHead>Complexidade</TableHead><TableHead className="text-right">Ações</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow><TableCell colSpan={5} className="text-center py-10 text-muted-foreground">Carregando...</TableCell></TableRow>
                  ) : filtered.length === 0 ? (
                    <TableRow><TableCell colSpan={5} className="text-center py-10 text-muted-foreground">Nenhum procedimento cadastrado. Use a aba "Importar do SIGTAP" para adicionar.</TableCell></TableRow>
                  ) : filtered.map(item => (
                    <TableRow key={item.id} className="hover:bg-muted/30">
                      <TableCell className="font-mono text-sm font-medium">{item.codigo}</TableCell>
                      <TableCell className="text-sm">{item.descricao}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{item.grupo ?? '—'}</TableCell>
                      <TableCell>{item.complexidade ? <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${complexBadge(item.complexidade)}`}>{item.complexidade}</span> : '—'}</TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild><Button variant="ghost" size="sm" className="h-8 w-8 p-0"><MoreVertical className="w-4 h-4" /></Button></DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => abrir(item)}><Edit className="w-4 h-4 mr-2" />Editar</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => excluir(item.id)} disabled={item.ativo === false} className="text-destructive"><Trash2 className="w-4 h-4 mr-2" />Desativar</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sigtap" className="mt-4">
          <Card className="shadow-card border-border">
            <CardHeader className="pb-4">
              <CardTitle className="text-base flex items-center gap-2"><Globe className="w-4 h-4 text-primary" />Buscar no SIGTAP (DATASUS)</CardTitle>
              <p className="text-sm text-muted-foreground">Pesquise procedimentos da tabela oficial SIGTAP e importe com um clique.</p>
              <div className="flex gap-2 mt-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Buscar por código ou nome do procedimento..."
                    value={sigtapSearch}
                    onChange={e => setSigtapSearch(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && buscarSigtap()}
                    className="pl-9"
                  />
                </div>
                <Button onClick={buscarSigtap} disabled={loadingSigtap} className="gap-1.5">
                  {loadingSigtap ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                  Buscar
                </Button>
                <Button
                  variant="secondary"
                  onClick={importarTodos}
                  disabled={importing === '__all__'}
                  className="gap-1.5 whitespace-nowrap"
                >
                  {importing === '__all__' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                  Importar Todos
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader><TableRow className="bg-muted/40">
                  <TableHead>Código</TableHead><TableHead>Procedimento</TableHead><TableHead>Grupo</TableHead><TableHead>Complexidade</TableHead><TableHead className="text-right">Ação</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {sigtapFiltered.map(proc => {
                    const jaCadastrado = items.some(i => i.codigo === proc.CO_PROCEDIMENTO);
                    return (
                      <TableRow key={proc.CO_PROCEDIMENTO} className="hover:bg-muted/30">
                        <TableCell className="font-mono text-sm font-medium">{proc.CO_PROCEDIMENTO}</TableCell>
                        <TableCell className="text-sm max-w-xs">{proc.NO_PROCEDIMENTO}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{proc.NO_GRUPO ?? '—'}</TableCell>
                        <TableCell>{proc.DS_COMPLEXIDADE ? <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${complexBadge(proc.DS_COMPLEXIDADE)}`}>{proc.DS_COMPLEXIDADE}</span> : '—'}</TableCell>
                        <TableCell className="text-right">
                          {jaCadastrado ? (
                            <Badge variant="outline" className="text-xs text-muted-foreground">Já importado</Badge>
                          ) : (
                            <Button
                              size="sm" variant="outline"
                              onClick={() => importarSigtap(proc)}
                              disabled={importing === proc.CO_PROCEDIMENTO}
                              className="gap-1.5 text-xs h-7"
                            >
                              {importing === proc.CO_PROCEDIMENTO ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
                              Importar
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editando ? 'Editar Procedimento' : 'Novo Procedimento'}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Código SIGTAP *</Label><Input placeholder="Ex: 0301010064" value={form.codigo} onChange={e => setForm(f => ({ ...f, codigo: e.target.value }))} /></div>
              <div className="space-y-1.5"><Label>Complexidade</Label>
                <Select value={form.complexidade} onValueChange={v => setForm(f => ({ ...f, complexidade: v }))}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>{COMPLEXIDADES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5"><Label>Descrição *</Label><Input placeholder="Nome do procedimento" value={form.descricao} onChange={e => setForm(f => ({ ...f, descricao: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Grupo</Label><Input placeholder="Ex: Consultas" value={form.grupo} onChange={e => setForm(f => ({ ...f, grupo: e.target.value }))} /></div>
              <div className="space-y-1.5"><Label>Subgrupo</Label><Input placeholder="Ex: Clínica Médica" value={form.subgrupo} onChange={e => setForm(f => ({ ...f, subgrupo: e.target.value }))} /></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(false)}>Cancelar</Button>
            <Button onClick={salvar} disabled={saving}>{saving ? 'Salvando...' : editando ? 'Salvar' : 'Criar'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
