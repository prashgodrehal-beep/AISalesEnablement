import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Building2, Users, BarChart3, Bot, Shield, Zap } from "lucide-react";

export default function Login() {
  const handleLogin = () => {
    window.location.href = "/api/login";
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50 dark:from-gray-900 dark:via-gray-800 dark:to-blue-900 flex items-center justify-center p-4">
      <div className="w-full max-w-6xl grid lg:grid-cols-2 gap-8 items-center">
        {/* Left side - Marketing content */}
        <div className="space-y-8">
          <div className="space-y-4">
            <div className="flex items-center space-x-2">
              <Building2 className="h-8 w-8 text-blue-600" />
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
                AI Sales Enablement
              </h1>
            </div>
            <p className="text-xl text-gray-600 dark:text-gray-300">
              Supercharge your sales team with AI-powered insights, automated workflows, and intelligent pipeline management.
            </p>
          </div>

          {/* Feature highlights */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="flex items-start space-x-3">
              <div className="flex-shrink-0 w-10 h-10 bg-blue-100 dark:bg-blue-900 rounded-lg flex items-center justify-center">
                <Users className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-white">Contact Management</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Organize and track all your leads and customers
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3">
              <div className="flex-shrink-0 w-10 h-10 bg-green-100 dark:bg-green-900 rounded-lg flex items-center justify-center">
                <BarChart3 className="h-5 w-5 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-white">Sales Pipeline</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Track deals through every stage of your process
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3">
              <div className="flex-shrink-0 w-10 h-10 bg-purple-100 dark:bg-purple-900 rounded-lg flex items-center justify-center">
                <Bot className="h-5 w-5 text-purple-600 dark:text-purple-400" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-white">AI Insights</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Get intelligent recommendations to close more deals
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3">
              <div className="flex-shrink-0 w-10 h-10 bg-orange-100 dark:bg-orange-900 rounded-lg flex items-center justify-center">
                <Zap className="h-5 w-5 text-orange-600 dark:text-orange-400" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-white">Automation</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Automate repetitive tasks and workflows
                </p>
              </div>
            </div>
          </div>

          {/* Trust indicators */}
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary" className="flex items-center space-x-1">
              <Shield className="h-3 w-3" />
              <span>Enterprise Security</span>
            </Badge>
            <Badge variant="secondary">Multi-tenant</Badge>
            <Badge variant="secondary">GDPR Compliant</Badge>
            <Badge variant="secondary">24/7 Support</Badge>
          </div>
        </div>

        {/* Right side - Login form */}
        <div className="flex justify-center lg:justify-end">
          <Card className="w-full max-w-md shadow-xl">
            <CardHeader className="space-y-2 text-center">
              <CardTitle className="text-2xl">Welcome Back</CardTitle>
              <CardDescription>
                Sign in to access your sales dashboard and AI-powered insights
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <Button 
                  onClick={handleLogin}
                  className="w-full h-11 text-base"
                  data-testid="button-login"
                >
                  <Building2 className="h-5 w-5 mr-2" />
                  Sign in with Replit
                </Button>
              </div>

              <div className="text-center space-y-2">
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  New to our platform?
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-500">
                  Your personal organization will be created automatically when you sign up.
                </p>
              </div>

              <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                <div className="text-xs text-gray-500 dark:text-gray-500 text-center space-y-1">
                  <p>By signing in, you agree to our Terms of Service</p>
                  <p>and Privacy Policy. All data is encrypted and secure.</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}