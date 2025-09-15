import { Brain, BarChart3, Users, TrendingUp, Bot, BarChart, Settings, BookOpen, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { Link, useLocation } from "wouter";

const navigation = [
  { name: "Dashboard", icon: BarChart3, href: "/", current: true },
  { name: "Contacts", icon: Users, href: "/contacts", current: false },
  { name: "Pipeline", icon: TrendingUp, href: "/pipeline", current: false },
  { name: "AI Insights", icon: Bot, href: "/ai-insights", current: false },
  { name: "AI Knowledge", icon: BookOpen, href: "/knowledge", current: false },
  { name: "Automation", icon: Zap, href: "/automation", current: false },
  { name: "Reports", icon: BarChart, href: "/reports", current: false },
  { name: "Settings", icon: Settings, href: "/settings", current: false },
];

export function Sidebar() {
  const [location] = useLocation();
  return (
    <div className="w-64 bg-card border-r border-border flex flex-col">
      {/* Logo */}
      <div className="p-6 border-b border-border">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
            <Brain className="h-4 w-4 text-primary-foreground" />
          </div>
          <span className="text-lg font-semibold text-foreground">SalesAI Pro</span>
        </div>
      </div>
      
      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-2">
        {navigation.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "flex items-center space-x-3 px-3 py-2 text-sm font-medium rounded-md transition-colors",
                location === item.href
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent"
              )}
              data-testid={`nav-${item.name.toLowerCase().replace(' ', '-')}`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>
      
      {/* User Profile */}
      <div className="p-4 border-t border-border">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-muted rounded-full flex items-center justify-center">
            <Users className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">Sarah Chen</p>
            <p className="text-xs text-muted-foreground truncate">Sales Manager</p>
          </div>
        </div>
      </div>
    </div>
  );
}
