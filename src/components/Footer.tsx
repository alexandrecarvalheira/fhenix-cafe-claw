export function Footer() {
  return (
    <footer
      className="w-full py-3 border-t border-gray-600"
      style={{ backgroundColor: "#011623" }}
    >
      <div className="container mx-auto px-4 flex flex-col items-center space-y-3">
        {/* Made with CoFHE */}
        <div className="text-sm text-gray-300">
          Made with ❤️ using CoFHE
        </div>
      </div>
    </footer>
  );
}
