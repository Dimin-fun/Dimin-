export default function TreeLighting() {
  return (
    <>
      <hemisphereLight args={["#fffbe9", "#b6c697", 1.72]} />
      <directionalLight position={[-4, 7, 4]} color="#fffae6" intensity={2.35} />
      <directionalLight position={[3, 4, -4]} color="#eff9cd" intensity={2.4} />
      <directionalLight position={[3, 1, 3]} color="#dcf4e2" intensity={0.53} />
    </>
  );
}
