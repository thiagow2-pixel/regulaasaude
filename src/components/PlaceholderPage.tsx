import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AppLayout } from '@/components/layout/AppLayout';

interface PlaceholderPageProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
}

export function PlaceholderPage({ title, description, icon }: PlaceholderPageProps) {
  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">{title}</h1>
        {description && <p className="text-muted-foreground mt-1">{description}</p>}
      </div>
      <Card className="shadow-card border-border">
        <CardContent className="flex flex-col items-center justify-center py-16 text-center">
          {icon && <div className="mb-4 text-muted-foreground">{icon}</div>}
          <h3 className="text-lg font-semibold text-foreground mb-2">Módulo em Desenvolvimento</h3>
          <p className="text-muted-foreground text-sm max-w-sm">
            Este módulo está sendo implementado. Em breve estará disponível com todas as funcionalidades.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
