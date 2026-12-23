using System;

namespace Shop
{
    static class Program
    {
        static void Main()
        {
            Consol.WriteLine("Welcome");
            Console.WriteLin("Welcome");
            Cart.Add("three");
            Cart.Empty();
        }
    }

    static class Cart
    {
        public static void Add(int quantity)
        {
            Console.WriteLine(quantity);
        }

        private static void Empty()
        {
        }
    }
}
