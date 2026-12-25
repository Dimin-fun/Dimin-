import { NavigationLink } from "@/components/ui/Button";
import { SectionHeading } from "@/components/ui/Feedback";
import Icon from "@/components/ui/Icon";

/** @param {{label:React.ReactNode,title:string,children:React.ReactNode,href?:string,action?:string}} props */
export default function Section({
  label,
  title,
  children,
  href = "/",
  action = "Back to overview",
}) {
  return (
    <article className="content">
      <SectionHeading label={label} title={title} level={1} />
      {children}
      <NavigationLink className="action" href={href}>
        {action}
        <Icon name="arrow" />
      </NavigationLink>
    </article>
  );
}
