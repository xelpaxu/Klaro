import Image from "next/image";
import Link from "next/link";
import logo from "../../public/klaro-logo.png";

export default function KlaroBrand() {
  return (
    <Link href="/" className="klaro-brand" aria-label="Klaro home">
      <Image src={logo} alt="" width={44} height={44} />
      <span>Klaro</span>
    </Link>
  );
}
