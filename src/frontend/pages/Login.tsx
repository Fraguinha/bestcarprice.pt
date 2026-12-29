import { Helmet } from "react-helmet-async";
import { Navigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { API_ENDPOINTS } from "@/lib/constants";

function getErrorMessage(error: string | null): string | null {
  if (!error) return null;
  if (error === "forbidden" || error === "access_denied") {
    return "A sua conta não tem permissão para aceder a esta área.";
  }
  return "Não foi possível concluir a autenticação. Tente novamente.";
}

export default function Login() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const error = searchParams.get("error");
  const errorMessage = getErrorMessage(error);
  const isForbidden = error === "forbidden" || error === "access_denied";

  if (user) {
    return <Navigate to="/admin" replace />;
  }

  return (
    <><Helmet><title>Entrar | Best Car Price</title></Helmet><div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <span className="font-logo text-xl text-foreground">
            BEST <span className="wordmark-gold">CAR</span> PRICE
          </span>
        </CardHeader>
        <CardContent className="space-y-4">
          {errorMessage && (
            <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-center text-sm text-destructive">
              {errorMessage}
            </p>
          )}
          <Button asChild className="w-full">
            <a href={API_ENDPOINTS.LOGIN}>Entrar com SSO</a>
          </Button>
          {isForbidden && (
            <Button asChild variant="outline" className="w-full">
              <a href="/api/auth/sso-logout">Mudar de conta</a>
            </Button>
          )}
        </CardContent>
      </Card>
    </div></>
  );
}
